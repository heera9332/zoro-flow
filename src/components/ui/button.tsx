import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'box-border inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[12.5px] font-medium leading-none transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'border-0 bg-primary text-primary-foreground shadow-xs hover:opacity-90',
        destructive:
          'border-0 bg-destructive text-destructive-foreground shadow-xs hover:opacity-90',
        outline:
          'border border-solid border-input bg-background text-foreground shadow-xs hover:bg-accent hover:text-accent-foreground',
        secondary: 'border-0 bg-secondary text-secondary-foreground shadow-xs hover:bg-accent',
        ghost:
          'border-0 bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground',
        link: 'border-0 bg-transparent text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-3.5 py-2 text-[13px]',
        sm: 'h-8 rounded-md px-3 text-[12.5px]',
        xs: 'h-7 rounded-sm px-2.5 text-[12px]',
        lg: 'h-10 rounded-md px-4 text-[13.5px]',
        icon: 'h-9 w-9',
        'icon-xs': 'h-6 w-6 rounded-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        data-slot="button"
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
