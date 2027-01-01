import test from 'node:test'
import assert from 'node:assert/strict'
import { isBlockedAddress, parsePublicHttpUrl } from '../src/lib/public-url.ts'

test('blocks private, link-local, CGNAT and reserved IPv4 ranges', () => {
  const blocked = [
    '0.0.0.0',
    '10.1.2.3',
    '127.0.0.1',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254', // cloud metadata
    '100.100.100.200', // Alibaba metadata
    '198.18.0.1',
    '192.0.0.1',
    '192.0.2.10',
    '198.51.100.7',
    '203.0.113.9',
    '224.0.0.1',
    '255.255.255.255',
  ]
  for (const ip of blocked) {
    assert.equal(isBlockedAddress(ip), true, `${ip} should be blocked`)
  }
})

test('allows public IPv4 addresses', () => {
  for (const ip of ['8.8.8.8', '1.1.1.1', '93.184.216.34', '172.32.0.1']) {
    assert.equal(isBlockedAddress(ip), false, `${ip} should be allowed`)
  }
})

test('blocks loopback, private, multicast and IPv4-embedding IPv6', () => {
  const blocked = [
    '::',
    '::1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
    '2002:7f00:1::1', // 6to4 embedding 127.0.0.1
  ]
  for (const ip of blocked) {
    assert.equal(isBlockedAddress(ip), true, `${ip} should be blocked`)
  }
})

test('allows a public IPv6 address', () => {
  assert.equal(isBlockedAddress('2606:4700:4700::1111'), false)
})

test('rejects non-http schemes and localhost URLs', () => {
  assert.equal(parsePublicHttpUrl('ftp://example.com'), null)
  assert.equal(parsePublicHttpUrl('file:///etc/passwd'), null)
  assert.equal(parsePublicHttpUrl('javascript:alert(1)'), null)
  assert.equal(parsePublicHttpUrl('http://localhost:3000'), null)
  assert.equal(parsePublicHttpUrl('http://foo.localhost'), null)
  assert.equal(parsePublicHttpUrl('http://127.0.0.1'), null)
  assert.equal(parsePublicHttpUrl(''), null)
})

test('accepts public URLs and defaults to https', () => {
  assert.equal(parsePublicHttpUrl('https://example.com/a')?.hostname, 'example.com')
  assert.equal(parsePublicHttpUrl('example.com')?.protocol, 'https:')
  assert.equal(parsePublicHttpUrl('//example.com')?.protocol, 'https:')
})
