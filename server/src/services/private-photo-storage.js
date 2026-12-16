import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

const bucket = () => process.env.STUDENT_PHOTO_BUCKET || "sanskar-student-photos";

function createClient() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION || "ap-southeast-1";

  if (!endpoint || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    throw new Error("Private student photo storage is not configured.");
  }

  return new S3Client({
    region,
    endpoint,
    forcePathStyle: true,
    maxAttempts: 3,
  });
}

function logStorageError(operation, error) {
  console.error("[Neon private photo storage]", {
    operation,
    name: error?.name,
    code: error?.Code || error?.code,
    httpStatusCode: error?.$metadata?.httpStatusCode,
    requestId: error?.$metadata?.requestId,
    message: error?.message,
  });
}

export async function putPrivatePhoto(key, buffer, mime) {
  try {
    const client = createClient();
    await client.send(new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: buffer,
      ContentType: mime,
      ContentLength: buffer.length,
      CacheControl: "private, no-store",
    }));
  } catch (error) {
    logStorageError("PutObject", error);
    throw new Error("Private photo upload failed.", { cause: error });
  }
}

export async function getPrivatePhoto(key) {
  try {
    const client = createClient();
    const response = await client.send(new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
    }));

    if (!response.Body) return null;

    return {
      buffer: Buffer.from(await response.Body.transformToByteArray()),
      contentType: response.ContentType || "application/octet-stream",
    };
  } catch (error) {
    if (error?.$metadata?.httpStatusCode === 404 || error?.name === "NoSuchKey") {
      return null;
    }
    logStorageError("GetObject", error);
    throw error;
  }
}

export async function deletePrivatePhoto(key) {
  if (!key) return;

  try {
    const client = createClient();
    await client.send(new DeleteObjectCommand({
      Bucket: bucket(),
      Key: key,
    }));
  } catch (error) {
    logStorageError("DeleteObject", error);
    throw error;
  }
}
