import * as React from 'react'
import {
  BrandShell,
  BrandHeading,
  BrandBody,
  BrandCode,
  BrandMuted,
} from './_brand'

interface LinkConfirmationEmailProps {
  code: string
  minutes: number
}

/** Sent when a member signs in with Honest Money and their email already has a NectarGIVE account. */
export const LinkConfirmationEmail = ({ code, minutes }: LinkConfirmationEmailProps) => (
  <BrandShell preview="Your NectarGIVE confirmation code">
    <BrandHeading>Confirm it's your account</BrandHeading>
    <BrandBody>
      Someone just signed in to NectarGIVE with an Honest Money membership that
      uses this email. Enter this code in NectarGIVE to join your existing
      NectarGIVE account to that membership.
    </BrandBody>
    <BrandCode>{code}</BrandCode>
    <BrandMuted>
      The code works for {minutes} minutes. Enter it only on the NectarGIVE page
      that asked for it, and never share it with anyone. If this wasn't you,
      ignore this email and nothing will change.
    </BrandMuted>
  </BrandShell>
)

export default LinkConfirmationEmail
