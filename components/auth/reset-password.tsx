'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { AuthShell } from '@/components/auth/auth-shell'
import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Eye, EyeOff } from 'lucide-react'

const resetPasswordOtpSchema = z.object({
  otp: z.string().min(6, "Please enter the 6-digit code"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
})

type ResetPasswordOtpInput = z.infer<typeof resetPasswordOtpSchema>

export function ResetPassword() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    const storedEmail = sessionStorage.getItem("reset_email")
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (storedEmail) setEmail(storedEmail)
  }, [])

  const form = useForm<ResetPasswordOtpInput>({
    resolver: zodResolver(resetPasswordOtpSchema),
    defaultValues: { otp: '', password: '', confirmPassword: '' },
  })

  async function onSubmit(data: ResetPasswordOtpInput) {
    if (!email) {
      toast.error("Email not found. Please go back and request a new reset code.")
      return
    }

    setIsLoading(true)
    await authClient.emailOtp.resetPassword({
      email,
      otp: data.otp,
      password: data.password,
    }, {
      onSuccess: () => {
        toast.success("Password reset successfully! Please log in.")
        sessionStorage.removeItem("reset_email")
        router.push("/auth/sign-in")
      },
      onError: (ctx) => {
        form.setError('root', { message: ctx.error.message })
        toast.error(ctx.error.message)
        setIsLoading(false)
      }
    })
    setIsLoading(false)
  }

  async function handleResendOtp() {
    if (!email) {
      toast.error("Email not found. Please go back and request a new reset code.")
      return
    }
    await authClient.emailOtp.sendVerificationOtp({ email, type: "forget-password" }, {
      onSuccess: () => { toast.success("A new reset code has been sent to your email.") },
      onError: (ctx) => { toast.error(ctx.error.message) },
    })
  }

  if (!email) {
    return (
      <AuthShell title="Session expired" subtitle="Please request a new password reset code.">
        <Button className="w-full" render={<Link href="/auth/forgot-password" />} nativeButton={false}>
          Request reset code
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle={`Enter the 6-digit code sent to ${email} and your new password`}
      footer={
        <>
          Remember your password?{' '}
          <Link href="/auth/sign-in" className="font-semibold text-ink hover:underline">Sign in</Link>
        </>
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="otp"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Verification code</FormLabel>
                <FormControl>
                  <InputOTP maxLength={6} {...field}>
                    <InputOTPGroup className="w-full flex justify-between">
                      <InputOTPSlot index={0} className="flex-1" />
                      <InputOTPSlot index={1} className="flex-1" />
                      <InputOTPSlot index={2} className="flex-1" />
                      <InputOTPSlot index={3} className="flex-1" />
                      <InputOTPSlot index={4} className="flex-1" />
                      <InputOTPSlot index={5} className="flex-1" />
                    </InputOTPGroup>
                  </InputOTP>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input type={showPassword ? 'text' : 'password'} placeholder="••••••••" className="pr-10" {...field} />
                    <button type="button" className="absolute right-0 top-0 flex h-full items-center px-3 text-ink-faint hover:text-ink-muted" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      <span className="sr-only">{showPassword ? 'Hide password' : 'Show password'}</span>
                    </button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm password</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input type={showConfirmPassword ? 'text' : 'password'} placeholder="••••••••" className="pr-10" {...field} />
                    <button type="button" className="absolute right-0 top-0 flex h-full items-center px-3 text-ink-faint hover:text-ink-muted" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      <span className="sr-only">{showConfirmPassword ? 'Hide password' : 'Show password'}</span>
                    </button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button className="w-full" type="submit" disabled={isLoading}>
            {isLoading ? 'Updating...' : 'Reset password'}
          </Button>
        </form>
      </Form>

      <div className="mt-4 text-center">
        <button type="button" onClick={handleResendOtp} className="text-sm font-medium text-ink-muted hover:text-ink">
          Didn&apos;t receive the code? Resend
        </button>
      </div>
    </AuthShell>
  )
}
