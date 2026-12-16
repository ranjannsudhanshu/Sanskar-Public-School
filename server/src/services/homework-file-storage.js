import crypto from "node:crypto";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
]);

function getClient() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION || "ap-southeast-1";
  if (!endpoint || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    throw new Error("Homework file storage is not configured.");
  }
  return new S3Client({ region, endpoint, forcePathStyle: true, maxAttempts: 3 });
}

function getBucket() {
  return process.env.HOMEWORK_FILES_BUCKET || process.env.STUDENT_PHOTO_BUCKET || "sanskar-student-photos";
}

export function validateHomeworkFile(buffer, mime) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 1 || buffer.length > MAX_FILE_BYTES) return false;
  if (!ALLOWED_MIME.has(mime)) return false;
  if (mime === "application/pdf") return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  if (mime === "image/jpeg") return buffer.length > 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  if (mime === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (mime === "image/webp") return buffer.length > 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (mime === "text/plain") return !buffer.includes(0);
  if (mime === "application/msword") return buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]));
  if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return buffer.length > 4 && buffer.subarray(0, 4).equals(Buffer.from([0x50,0x4b,0x03,0x04]));
  return false;
}

export async function putHomeworkFile(prefix, buffer, mime, originalName) {
  if (!validateHomeworkFile(buffer, mime)) throw new Error("Invalid homework file. Allowed: PDF, DOC, DOCX, JPG, PNG, WebP or TXT up to 15 MB.");
  const extension = String(originalName || "").split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
  const key = `homework/${prefix}/${crypto.randomUUID()}.${extension}`;
  await getClient().send(new PutObjectCommand({
    Bucket: getBucket(),
    Key: key,
    Body: buffer,
    ContentType: mime,
    ContentLength: buffer.length,
    CacheControl: "private, no-store",
  }));
  return key;
}

export async function getHomeworkFile(key) {
  const response = await getClient().send(new GetObjectCommand({ Bucket: getBucket(), Key: key }));
  if (!response.Body) return null;
  return {
    buffer: Buffer.from(await response.Body.transformToByteArray()),
    contentType: response.ContentType || "application/octet-stream",
  };
}

export async function deleteHomeworkFile(key) {
  if (!key) return;
  await getClient().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: key }));
}

export const HOMEWORK_MAX_FILE_BYTES = MAX_FILE_BYTES;
