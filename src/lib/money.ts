/** All money maths is done in integer paise to avoid floating-point drift. */
export const toPaise = (rupees: number) => Math.round(rupees * 100)
export const fromPaise = (paise: number) => paise / 100
const fmt = (digits: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: digits, maximumFractionDigits: digits })
const whole = fmt(0), withPaise = fmt(2)
/** ₹1,200 for whole rupees, ₹4,575.50 when there are paise (never ₹4,575.5). */
export const formatINR = (rupees: number) => (Number.isInteger(rupees) ? whole : withPaise).format(rupees)
/** Sum rupee amounts via paise (0.1 + 0.2 === 0.3 here). Use for every money total across bills. */
export const sumINR = (amounts: number[]) => fromPaise(amounts.reduce((s, a) => s + toPaise(a), 0))
