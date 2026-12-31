'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { verifyEmailSchema, type VerifyEmailInput } from '@/lib/auth-schemas'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { AuthShell } from '@/components/auth/auth-shell'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export function VerifyEmail() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)
  const [countdown, setCountdown] = useState(60)
  const [canResend, setCanResend] = useState(false)
  const [email, setEmail] = useState('')

  useEffect(() => {
    const storedEmail = sessionStorage.getItem("verify_email")
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (storedEmail) setEmail(storedEmail)
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    if (countdown > 0 && !canResend) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCanResend(true)
    }
    return () => clearTimeout(timer)
  }, [countdown, canResend])

  const form = useForm<VerifyEmailInput>({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: { code: '' },
  })

  async function onSubmit(data: VerifyEmailInput) {
    setIsLoading(true)
    await authClient.emailOtp.verifyEmail({
        email,
        otp: data.code,
    }, {
        onSuccess: () => {
            toast.success("Email verified successfully!")
            sessionStorage.removeItem("verify_email")
            router.push("/auth/sign-in")
        },
        onError: (ctx) => {
             form.setError('root', { message: ctx.error.message })
             toast.error(ctx.error.message)
             setIsLoading(false)
        }
    })
  }

  async function handleResendCode() {
    if (!email) {
        toast.error("No email found to resend code.")
        return
    }
    setResendLoading(true)
    setCanResend(false)
    setCountdown(60)

    await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification"
    }, {
        onSuccess: () => {
             toast.success("Code resent! Check your email.")
             setResendLoading(false)
        },
        onError: (ctx) => {
            toast.error(ctx.error.message)
            setCanResend(true)
            setCountdown(0)
            setResendLoading(false)
        }
    })
  }

  return (
    <AuthShell title="Verify your email" subtitle={`We sent a verification code to ${email || "your email"}`}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Verification code</FormLabel>
                <FormControl>
                  <InputOTP maxLength={6} {...field}>
                    <InputOTPGroup className="w-full justify-center">
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                      <InputOTPSlot index={3} />
                      <InputOTPSlot index={4} />
                      <InputOTPSlot index={5} />
                    </InputOTPGroup>
                  </InputOTP>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button className="w-full" type="submit" disabled={isLoading}>
            {isLoading ? 'Verifying...' : 'Verify email'}
          </Button>
        </form>
      </Form>

      <div className="mt-4 text-center text-sm text-ink-muted">
        Didn&apos;t receive the code?{' '}
        <button
          type="button"
          disabled={!canResend || resendLoading}
          onClick={handleResendCode}
          className="font-semibold text-ink hover:underline disabled:opacity-50 disabled:no-underline"
        >
          {resendLoading ? 'Resending...' : canResend ? 'Resend' : `Resend in ${countdown}s`}
        </button>
      </div>
    </AuthShell>
  )
}
