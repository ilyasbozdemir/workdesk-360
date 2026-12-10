import React, { useEffect, useRef, useState } from "react";
import Decimal from "decimal.js";
import { BidPriceInputProps } from "./types";

function formatTrDisplay(val: number): string {
  if (val === 0) return "";
  const dec = new Decimal(val);
  const dp = Math.min(4, Math.max(2, dec.decimalPlaces()));
  return val.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: dp,
  });
}

export const BidPriceInput: React.FC<BidPriceInputProps> = ({
  initialValue,
  onChange,
  isLowest,
  isExcelStyle,
  onKeyDown,
  onFocus,
  onBlur,
  inputRef,
  ...restProps
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [tempValue, setTempValue] = useState("");
  const latestRef = useRef({ isFocused: false, tempValue: "", initialValue, onChange });
  latestRef.current = { isFocused, tempValue, initialValue, onChange };

  useEffect(() => {
    if (!isFocused) {
      setTempValue(formatTrDisplay(initialValue));
    }
  }, [initialValue, isFocused]);

  // Sekme değişimi veya bileşen kapanışı sırasında odaklanılmış ama henüz blur olmamış fiyatı kaydet
  useEffect(() => {
    return () => {
      const { isFocused: wasFocused, tempValue: raw, initialValue: initVal, onChange: commit } =
        latestRef.current;
      if (!wasFocused) return;
      const trimmed = raw.trim();
      if (!trimmed) {
        return;
      }
      const cleanValue = trimmed.replace(/\./g, "").replace(",", ".");
      try {
        const parsedDec = new Decimal(cleanValue);
        if (
          parsedDec.isFinite() &&
          !parsedDec.isNegative() &&
          !parsedDec.isZero() &&
          parsedDec.minus(initVal).abs().gt(1e-9)
        ) {
          commit(parsedDec.toString());
        }
      } catch {
        // ignore invalid partial input on unmount
      }
    };
  }, []);

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    onBlur?.(e);
    const trimmed = tempValue.trim();
    if (!trimmed) {
      if (initialValue !== 0) {
        setTempValue(formatTrDisplay(initialValue));
      }
      return;
    }
    const cleanValue = trimmed.replace(/\./g, "").replace(",", ".");
    let parsedDec: Decimal;
    try {
      parsedDec = new Decimal(cleanValue);
    } catch {
      setTempValue(formatTrDisplay(initialValue));
      return;
    }
    if (!parsedDec.isFinite() || parsedDec.isNegative()) {
      setTempValue(formatTrDisplay(initialValue));
      return;
    }
    // Boş/0 girişi mevcut geçerli fiyatı silmez; açık "temizle" akışı ayrıdır.
    if (parsedDec.isZero()) {
      setTempValue(formatTrDisplay(initialValue));
      return;
    }
    if (parsedDec.minus(initialValue).abs().gt(1e-9)) {
      onChange(parsedDec.toString());
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    // Odaklanınca kullanıcının düzenlemesi için ham temiz formatı göster:
    // Örneğin 1.500,00 ₺ yerine doğrudan "1500" veya küsurat varsa "1500,50"
    if (initialValue === 0) {
      setTempValue("");
    } else {
      const dec = new Decimal(initialValue);
      setTempValue(
        dec.decimalPlaces() > 0
          ? dec.toFixed(Math.min(4, Math.max(2, dec.decimalPlaces()))).replace(".", ",")
          : dec.toString(),
      );
    }
    // Kullanıcı tıkladığında veya Tab ile geçtiğinde tüm metni seç (yalnızca hala aktifse)
    const target = e.currentTarget;
    requestAnimationFrame(() => {
      if (document.activeElement === target) {
        target.select();
      }
    });
    onFocus?.(e);
  };

  const displayValue = isFocused
    ? tempValue
    : formatTrDisplay(initialValue);

  if (isExcelStyle) {
    return (
      <input
        ref={inputRef}
        title="Fiyat Gir"
        type="text"
        value={displayValue}
        placeholder="0,00"
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          const val = e.target.value;
          if (/^[0-9.,]*$/.test(val) || val === "") {
            setTempValue(val);
          }
        }}
        {...restProps}
        className={`w-full text-right text-xs font-mono bg-transparent border-0 focus:bg-blue-50/50 dark:focus:bg-blue-950/20 outline-none pl-6 pr-2.5 py-2.5 transition-all ${
          isLowest
            ? "font-bold text-emerald-700 dark:text-emerald-400"
            : "text-slate-800 dark:text-slate-200"
        }`}
      />
    );
  }

  return (
    <input
      ref={inputRef}
      title="Fiyat Gir"
      type="text"
      value={displayValue}
      placeholder="0,00"
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={onKeyDown}
      onChange={(e) => {
        const val = e.target.value;
        if (/^[0-9.,]*$/.test(val) || val === "") {
          setTempValue(val);
        }
      }}
      {...restProps}
      className={`w-full text-right text-xs font-mono rounded-lg border ${
        isLowest
          ? "border-emerald-400 dark:border-emerald-600 bg-emerald-50/30 focus:ring-emerald-500 focus:border-emerald-500 font-bold text-emerald-700 dark:text-emerald-400"
          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:ring-primary focus:border-primary"
      } pl-6 pr-2.5 py-1.5 focus:outline-none focus:ring-2 transition-all`}
    />
  );
};
