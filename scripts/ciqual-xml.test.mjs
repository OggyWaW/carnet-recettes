import { decodeEntities, readRecords } from './ciqual-xml.mjs'

const SAMPLE = `﻿<?xml version="1.0" encoding="utf-8" ?>
<TABLE>
   <COMPO>
      <alim_code> 1000 </alim_code>
      <const_code> 328 </const_code>
      <teneur> &lt; 0,5 </teneur>
      <min missing=" " />
   </COMPO>
   <COMPO>
      <alim_code> 1001 </alim_code>
      <const_code> 25000 </const_code>
      <teneur> 12,3 </teneur>
   </COMPO>
</TABLE>`

describe('readRecords', () => {
  it('reads every record with trimmed, decoded fields', () => {
    expect([...readRecords(SAMPLE.split('\n'), 'COMPO')]).toEqual([
      { alim_code: '1000', const_code: '328', teneur: '< 0,5', min: '' },
      { alim_code: '1001', const_code: '25000', teneur: '12,3' },
    ])
  })

  it('ignores other tags', () => {
    expect([...readRecords(SAMPLE.split('\n'), 'ALIM')]).toEqual([])
  })
})

describe('decodeEntities', () => {
  it('decodes XML entities', () => {
    expect(decodeEntities('Sirop d&apos;érable &amp; miel &lt; 1')).toBe("Sirop d'érable & miel < 1")
  })
})
