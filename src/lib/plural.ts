/** "1 pregunta", "2 preguntas". */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
