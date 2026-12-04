/**
 * Source/geometry provenance verification for reconstructed worlds.
 * The SHA-256 proves a metadata file matches the exact uploaded PLY bytes.
 * It does NOT verify the author's licence claims, geographic precision,
 * image correspondence or a survey-grade 3D model.
 */
export const WORLD_MANIFEST_MODEL = "facebook/map-anything-apache";
const HEX_SHA = /^[0-9a-f]{64}$/i;
const ALLOWED = new Set(["etalab-2.0","CC-BY-SA-4.0"]);
const validCoord=(x,min,max)=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const plainString=(x,max=160)=>typeof x==="string"?x.slice(0,max):null;

export function checkedWorldManifest(raw,pointCount,byteLength){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)
    ||raw.schemaVersion!==1||raw.type!=="predicted-multiview-pointcloud"
    ||raw.model!==WORLD_MANIFEST_MODEL||raw.modelLicense!=="Apache-2.0"
    ||raw.format!=="binary_little_endian_ply_xyzrgb"
    ||raw.points!==pointCount||raw.pointCloudBytes!==byteLength
    ||!HEX_SHA.test(raw.pointCloudSha256||"")){
    throw new Error("3D点群の形式・モデル・サイズ・ハッシュの出典情報が一致しません。");
  }
  if(raw.cameraPoseVerified!==false
    ||raw?.geographicReference?.registered===true
    ||raw?.estimatedGpsAlignment?.surveyVerified===true){
    throw new Error("この3D点群は測量済み／カメラ位置検証済みと偽っている可能性があります。");
  }
  if(!Array.isArray(raw.sourceImages)||raw.sourceImages.length<2||raw.sourceImages.length>12
    ||raw.sourceImages.some(x=>typeof x!=="string"||x.length>160||/[/\\]/.test(x))){
    throw new Error("2〜12枚の元画像名が出典情報に必要です。");
  }
  const geo=raw.geographicReference;
  let geographicAnchor=null;
  if(geo!==null&&geo!==undefined){
    if(!validCoord(geo.lat,-90,90)||!validCoord(geo.lon,-180,180)
      ||geo.registered!==false)throw new Error("3D世界のWGS84参照が不正です。");
    geographicAnchor={lat:geo.lat,lon:geo.lon,registered:false};
  }
  const reg=raw.estimatedGpsAlignment;
  let alignment=null;
  if(reg!==null&&reg!==undefined){
    const anchor=reg.anchorWGS84||{};
    if(reg.type!=="estimated-planar-local-ENU-similarity"
      ||reg.surveyVerified!==false||reg.heightAligned!==false
      ||!validCoord(anchor.lat,-90,90)||!validCoord(anchor.lon,-180,180)
      ||!Number.isFinite(reg.residualRmseMeters)||reg.residualRmseMeters<0
      ||!Number.isFinite(reg.scale)||reg.scale<=0
      ||!Number.isInteger(reg.cameraCount)||reg.cameraCount<2||reg.cameraCount>12){
      throw new Error("GPS位置合わせ推定値が不正です。");
    }
    alignment={
      anchor:{lat:anchor.lat,lon:anchor.lon},
      residualRmseMeters:reg.residualRmseMeters,
      scale:reg.scale,cameraCount:reg.cameraCount,
      heightAligned:false,surveyVerified:false
    };
  }
  const photos=raw.sourcePhotoAttribution;
  if(photos!==null&&photos!==undefined
    &&(!Array.isArray(photos)||photos.length>12)){
    throw new Error("出典情報の枚数が不正です。");
  }
  const attribution=(photos||[]).map(record=>{
    if(!record||typeof record!=="object"||Array.isArray(record)){
      throw new Error("写真出典のレコードが不正です。");
    }
    if(typeof record.licenseSpdx==="string"&&!ALLOWED.has(record.licenseSpdx)){
      throw new Error("未確認の利用ライセンスです。");
    }
    return {
      filename:plainString(record.filename,160),
      provider:plainString(record.provider,50),
      creator:plainString(record.creator,100),
      license:plainString(record.license,90),
      licenseSpdx:plainString(record.licenseSpdx,50),
      licenseUrl:plainString(record.licenseUrl,350),
      viewerUrl:plainString(record.viewerUrl,350),
      captureDate:plainString(record.captureDate,30)
    };
  });
  return {
    sha256:raw.pointCloudSha256.toLowerCase(),
    points:pointCount,bytes:byteLength,sourceCount:raw.sourceImages.length,
    sourceImages:raw.sourceImages.slice(),
    sourcePhotoAttribution:attribution,
    geographicAnchor,
    estimatedGpsAlignment:alignment,
    model:WORLD_MANIFEST_MODEL,modelLicense:"Apache-2.0",
    independentlyVerified:false,
    noObservedGeometryFabricated:true
  };
}
export async function verifyWorldManifest(raw,plyBytes,pointCount,{
  digest=(...args)=>globalThis.crypto?.subtle?.digest(...args)
}={}){
  if(!(plyBytes instanceof ArrayBuffer)){
    throw new TypeError("対応するPLYデータが見つかりません。");
  }
  const checked=checkedWorldManifest(raw,pointCount,plyBytes.byteLength);
  const hash=await digest("SHA-256",plyBytes);
  if(!(hash instanceof ArrayBuffer)||hash.byteLength!==32){
    throw new Error("SHA-256の照合ができません。");
  }
  const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");
  if(hex!==checked.sha256)throw new Error("出典JSONは別の3D点群用です。SHA-256が一致しません。");
  return {...checked,matchingPointCloudSha256:true};
}
