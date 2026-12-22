"use client";

import { useCallback, useRef, useState } from "react";

/** Para botones que llaman al servidor: `ejecutar` ignora una segunda llamada mientras la primera sigue en curso. */
export function useOcupado(): [boolean, <T>(f: () => Promise<T>) => Promise<T | undefined>] {
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const ejecutar = useCallback(async <T,>(f: () => Promise<T>) => {
    if (enCurso.current) return undefined;
    enCurso.current = true;
    setOcupado(true);
    try {
      return await f();
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }, []);
  return [ocupado, ejecutar];
}
