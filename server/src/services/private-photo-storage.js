import crypto from "node:crypto";

const bucket = () => process.env.STUDENT_PHOTO_BUCKET || "sanskar-student-photos";
const config = () => {
  const endpoint=process.env.AWS_ENDPOINT_URL_S3, accessKey=process.env.AWS_ACCESS_KEY_ID, secretKey=process.env.AWS_SECRET_ACCESS_KEY, region=process.env.AWS_REGION || "ap-southeast-1";
  if(!endpoint||!accessKey||!secretKey) throw new Error("Private student photo storage is not configured.");
  return {endpoint,accessKey,secretKey,region};
};
const sha = value => crypto.createHash("sha256").update(value).digest("hex");
const hmac = (key,value) => crypto.createHmac("sha256",key).update(value).digest();
function signedRequest(method,key,body=Buffer.alloc(0),contentType="") {
  const {endpoint,accessKey,secretKey,region}=config();
  const url=new URL(endpoint);
  url.pathname=`${url.pathname.replace(/\/$/,"")}/${bucket()}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const payloadHash=sha(body), amzDate=new Date().toISOString().replace(/[:-]|\.\d{3}/g,""), dateStamp=amzDate.slice(0,8);
  const headers={"host":url.host,"x-amz-content-sha256":payloadHash,"x-amz-date":amzDate};
  let signedHeaders="host;x-amz-content-sha256;x-amz-date";
  if(contentType){headers["content-type"]=contentType;signedHeaders="content-type;host;x-amz-content-sha256;x-amz-date";}
  const canonicalHeaders=Object.keys(headers).sort().map(k=>`${k}:${headers[k].trim()}\n`).join("");
  const canonicalRequest=[method,url.pathname,"",canonicalHeaders,signedHeaders,payloadHash].join("\n");
  const scope=`${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign=["AWS4-HMAC-SHA256",amzDate,scope,sha(canonicalRequest)].join("\n");
  const dateKey=hmac(Buffer.from("AWS4"+secretKey),dateStamp), regionKey=hmac(dateKey,region), serviceKey=hmac(regionKey,"s3"), signingKey=hmac(serviceKey,"aws4_request");
  const signature=crypto.createHmac("sha256",signingKey).update(stringToSign).digest("hex");
  headers.authorization=`AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return {url,headers};
}
export async function putPrivatePhoto(key,buffer,mime){
  const {url,headers}=signedRequest("PUT",key,buffer,mime);
  const response=await fetch(url,{method:"PUT",headers,body:buffer});
  if(!response.ok) throw new Error(`Private photo upload failed (${response.status}).`);
}
export async function getPrivatePhoto(key){
  const {url,headers}=signedRequest("GET",key);
  const response=await fetch(url,{method:"GET",headers});
  if(response.status===404)return null;
  if(!response.ok)throw new Error(`Private photo read failed (${response.status}).`);
  return {buffer:Buffer.from(await response.arrayBuffer()),contentType:response.headers.get("content-type")||"application/octet-stream"};
}
export async function deletePrivatePhoto(key){
  if(!key)return;
  const {url,headers}=signedRequest("DELETE",key);
  const response=await fetch(url,{method:"DELETE",headers});
  if(!response.ok&&response.status!==404)throw new Error(`Private photo delete failed (${response.status}).`);
}
