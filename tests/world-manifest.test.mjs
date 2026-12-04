import test from "node:test";
import assert from "node:assert/strict";
import {createHash,webcrypto} from "node:crypto";
import {verifyWorldManifest,checkedWorldManifest} from "../src/world-manifest.mjs";

const sample=new TextEncoder().encode("real-world-model-points").buffer;
const sha=createHash("sha256").update(Buffer.from(sample)).digest("hex");
const manifest=()=>({
  schemaVersion:1,type:"predicted-multiview-pointcloud",
  model:"facebook/map-anything-apache",modelLicense:"Apache-2.0",
  format:"binary_little_endian_ply_xyzrgb",
  points:345,pointCloudBytes:sample.byteLength,
  pointCloudSha256:sha,
  sourceImages:["01.jpg","02.jpg","03.jpg"],
  cameraPoseVerified:false,
  geographicReference:{lat:48.85987,lon:2.29472,registered:false},
  estimatedGpsAlignment:{
    type:"estimated-planar-local-ENU-similarity",
    anchorWGS84:{lat:48.85987,lon:2.29472},
    residualRmseMeters:0.86,scale:1.1,cameraCount:3,
    heightAligned:false,surveyVerified:false
  },
  sourcePhotoAttribution:[{
    filename:"01.jpg",provider:"panoramax",creator:"Paris contributor",
    license:"Etalab Open Licence 2.0",licenseSpdx:"etalab-2.0",
    licenseUrl:"https://www.data.gouv.fr/pages/legal/licences/etalab-2-0",
    viewerUrl:"https://api.panoramax.xyz/#focus=pic&pic=123"
  }]
});
const injectedDigest=(...args)=>webcrypto.subtle.digest(...args);

test("matching PLY SHA-256 proves only that JSON corresponds to those bytes",async()=>{
  const checked=await verifyWorldManifest(manifest(),sample,345,{digest:injectedDigest});
  assert.equal(checked.matchingPointCloudSha256,true);
  assert.equal(checked.sha256,sha);
  assert.equal(checked.points,345);
  assert.equal(checked.sourceCount,3);
  assert.equal(checked.sourcePhotoAttribution[0].creator,"Paris contributor");
  assert.equal(checked.estimatedGpsAlignment.residualRmseMeters,.86);
  assert.equal(checked.estimatedGpsAlignment.surveyVerified,false);
  assert.equal(checked.independentlyVerified,false);
});

test("wrong file contents, byte counts, point counts or claimed licence are rejected",async()=>{
  await assert.rejects(
    verifyWorldManifest(manifest(),
      new TextEncoder().encode("real-world-model-pointr").buffer,345,
      {digest:injectedDigest}),/SHA-256/
  );
  assert.throws(()=>checkedWorldManifest(manifest(),123,sample.byteLength),/一致/);
  assert.throws(()=>checkedWorldManifest({...manifest(),pointCloudBytes:2},345,sample.byteLength),/一致/);
  assert.throws(()=>checkedWorldManifest({...manifest(),modelLicense:"CC-BY-NC-4.0"},345,sample.byteLength),/一致/);
  assert.throws(()=>checkedWorldManifest({
    ...manifest(),sourcePhotoAttribution:[{
      filename:"01.jpg",licenseSpdx:"proprietary"}]
  },345,sample.byteLength),/未確認/);
});

test("a manifest cannot assert survey-grade registration for uncalibrated geometry",()=>{
  const georef=manifest();
  georef.geographicReference.registered=true;
  assert.throws(()=>checkedWorldManifest(georef,345,sample.byteLength),/測量済み/);
  const pose=manifest();pose.cameraPoseVerified=true;
  assert.throws(()=>checkedWorldManifest(pose,345,sample.byteLength),/測量済み/);
  const gps=manifest();gps.estimatedGpsAlignment.surveyVerified=true;
  assert.throws(()=>checkedWorldManifest(gps,345,sample.byteLength),/測量済み/);
  const bad=manifest();bad.estimatedGpsAlignment.residualRmseMeters=NaN;
  assert.throws(()=>checkedWorldManifest(bad,345,sample.byteLength),/位置合わせ/);
});

test("the selected model is the Apache 2.0 variant and output has no fabricated metric claims",()=>{
  const x=checkedWorldManifest({...manifest(),estimatedGpsAlignment:null,
    geographicReference:null,sourcePhotoAttribution:null},345,sample.byteLength);
  assert.equal(x.model,"facebook/map-anything-apache");
  assert.equal(x.geographicAnchor,null);
  assert.equal(x.estimatedGpsAlignment,null);
  assert.equal(x.sourcePhotoAttribution.length,0);
  assert.equal(x.noObservedGeometryFabricated,true);
});

test("a working crypto implementation is essential for a provenance match",async()=>{
  await assert.rejects(
    verifyWorldManifest(manifest(),sample,345,{digest:async()=>new ArrayBuffer(0)}),
    /SHA-256/
  );
});
