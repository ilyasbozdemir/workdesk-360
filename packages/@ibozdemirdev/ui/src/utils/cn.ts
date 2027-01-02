import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Tailwind sınıf adlarını koşullu olarak birleştirir ve çakışmaları çözer.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
