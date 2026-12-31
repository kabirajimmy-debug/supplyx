'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { signUpSchema, type SignUpInput } from '@/lib/auth-schemas'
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
import { AuthShell } from '@/components/auth/auth-shell'
import { Icons } from '@/components/icons'
import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Eye, EyeOff } from 'lucide-react'

export function SignUp() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  async function onSubmit(data: SignUpInput) {
    setIsLoading(true)
    await authClient.signUp.email({
        email: data.email,
        password: data.password,
        name: data.name,
        callbackURL: "/dashboard",
    }, {
        onSuccess: async () => {
            await authClient.emailOtp.sendVerificationOtp({
                email: data.email,
                type: "email-verification"
            }, {
                onSuccess: () => {
                    toast.success("Account created! Please check your email.")
                    sessionStorage.setItem("verify_email", data.email)
                    router.push("/auth/verify-email")
                },
                onError: () => {
                    toast.error("Account created but failed to send verification email. Please try resending.")
                    sessionStorage.setItem("verify_email", data.email)
                    router.push("/auth/verify-email")
                    setIsLoading(false)
                }
            })
        },
        onError: (ctx) => {
             form.setError('root', {
                message: ctx.error.message || "Signup failed",
             })
             toast.error(ctx.error.message)
             setIsLoading(false)
        }
    })
  }

  async function handleGoogleSignIn() {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: "/dashboard",
    }, {
      onError: (ctx) => {
        toast.error(ctx.error.message)
      }
    })
  }

  return (
    <AuthShell
      title="Create your organization"
      subtitle="You'll be set up as Org Admin for a brand-new workspace"
      footer={
        <>
          Already have an account?{' '}
          <Link href="/auth/sign-in" className="font-semibold text-ink hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {process.env.NEXT_PUBLIC_OPSVISION_SSO === "on" && (
        // Companies that pay for SupplyX on ops-vision.com sign in with their OPSVision account.
        <a
          href="/sso/opsvision/start"
          className="mb-3 flex h-10 w-full items-center justify-center gap-2 rounded-md border border-border bg-background text-sm font-medium hover:bg-muted"
        >
          <span aria-hidden className="grid h-4 w-4 place-items-center rounded-sm bg-primary text-[9px] font-bold text-primary-foreground">O</span>
          Continue with OPSVision
        </a>
      )}
      <Button type="button" variant="outline" className="w-full" disabled={isLoading} onClick={handleGoogleSignIn}>
        <Icons.google className="h-4 w-4" />
        <span>Continue with Google</span>
      </Button>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-ink-faint">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full name</FormLabel>
                <FormControl>
                  <Input placeholder="Jane Doe" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Work email</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="you@company.com" {...field} />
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
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      className="pr-10"
                      {...field}
                    />
                    <button
                      type="button"
                      className="absolute right-0 top-0 flex h-full items-center px-3 text-ink-faint hover:text-ink-muted"
                      onClick={() => setShowPassword(!showPassword)}
                    >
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
                    <Input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      className="pr-10"
                      {...field}
                    />
                    <button
                      type="button"
                      className="absolute right-0 top-0 flex h-full items-center px-3 text-ink-faint hover:text-ink-muted"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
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
            {isLoading ? 'Creating account...' : 'Continue'}
          </Button>
        </form>
      </Form>
    </AuthShell>
  )
}
