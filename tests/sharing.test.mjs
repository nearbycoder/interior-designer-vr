import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {deflateSync} from 'fflate'
import {Studio} from '../web/src/studio.js'
import {daily,encodeDesign,decodeDesign,documentFor,parseDesign,maxPayload,shareURL} from '../web/src/storage.js'

test('design links carry a compressed remix without studio cash or the original URL query',async()=>{
  const g=await Studio.load(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
  g.command('begin',1,4,0,5,1,99)
  const source=documentFor('plan','Coquelicot 🌺',g.read())
  const url=new URL(shareURL(source,'https://example.org/project/?tracking=test#home'))
  assert.equal(url.search,'')
  assert.equal(url.pathname,'/project/')
  const copy=decodeDesign(url.hash.slice(6))
  assert.deepEqual(copy,JSON.parse(JSON.stringify(source))) // JSON canonicalizes negative zero.
  assert.equal(copy.value.cash,undefined)
  assert.equal(g.write(copy.value,3),0)
  g.free()
})
test('invalid, oversized and ill-formed shares fail closed',()=>{
  assert.throws(()=>decodeDesign('=?'))
  assert.throws(()=>decodeDesign('a'.repeat(170000)))
  assert.throws(()=>decodeDesign(Buffer.from(deflateSync(new Uint8Array(maxPayload*4))).toString('base64url')))
  assert.throws(()=>parseDesign(JSON.stringify(documentFor('palette','a',{samples:[{color:-1,finish:9}]}))))
  const palette=documentFor('palette','Rose & terrazzo',{samples:[{color:0x655079,finish:26}]})
  assert.deepEqual(decodeDesign(encodeDesign(palette)),palette)
})
test('the daily brief has a UTC boundary and gives all players the same seed',()=>{
  const start=Date.parse('2026-07-12T00:00:00Z')
  assert.deepEqual(daily(start),daily(start+86399999))
  assert.notEqual(daily(start).seed,daily(start-1).seed)
})
