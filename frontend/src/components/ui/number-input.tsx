"use client"

import { useState, useEffect, useRef } from "react"
import { Input } from "./input"
import { formatNumberInput, parseFormattedNumber } from "@/lib/utils"

interface NumberInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  value?: number | string | null
  onChange?: (value: number) => void
  formatOnBlur?: boolean
}

export function NumberInput({ value, onChange, formatOnBlur = true, ...props }: NumberInputProps) {
  const [displayValue, setDisplayValue] = useState<string>("")
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Actualizar el valor mostrado cuando cambia el prop value
  useEffect(() => {
    if (!isFocused) {
      const formatted = formatNumberInput(value)
      setDisplayValue(formatted)
    }
  }, [value, isFocused])

  const handleFocus = () => {
    setIsFocused(true)
    // Mostrar el valor sin formato cuando se enfoca
    const numValue = typeof value === "string" ? parseFormattedNumber(value) : (value || 0)
    setDisplayValue(numValue.toString())
  }

  const handleBlur = () => {
    setIsFocused(false)
    // Parsear y formatear el valor cuando se desenfoca
    const parsed = parseFormattedNumber(displayValue)
    const formatted = formatNumberInput(parsed)
    setDisplayValue(formatted)
    if (onChange) {
      onChange(parsed)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    // Permitir solo números, punto y coma
    if (inputValue === "" || /^[\d.,]*$/.test(inputValue)) {
      setDisplayValue(inputValue)
      // Si no está enfocado, parsear y llamar onChange inmediatamente
      if (!formatOnBlur && onChange) {
        const parsed = parseFormattedNumber(inputValue)
        onChange(parsed)
      } else if (formatOnBlur && onChange && !isFocused) {
        // Si está en modo formatOnBlur pero no está enfocado, actualizar el valor
        const parsed = parseFormattedNumber(inputValue)
        onChange(parsed)
      }
    }
  }

  return (
    <Input
      {...props}
      ref={inputRef}
      type="text"
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      inputMode="numeric"
    />
  )
}

