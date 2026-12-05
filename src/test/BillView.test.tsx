import { render, screen } from '@testing-library/react'
import { BillView } from '../components/BillView'
import { formatINR } from '../lib/money'
import type { Bill } from '../db/types'

const bill: Bill = { billNo: 'B-0001', customerId: null, customerName: 'Ravi', customerPhone: '99', customerCity: 'Madurai', subtotal: 954, discountPercent: 0, discount: 0, total: 954, createdAt: '2026-11-15T10:00:00',
  items: [{ productId: 1, name: 'Sky shot 10 Pcs', unit: '1 Box', price: 300, quantity: 3, amount: 900 }, { productId: 2, name: '4" Lakshmi Crackers', unit: '1 Pkt', price: 54, quantity: 1, amount: 54 }] }

it('shows quantity and unit in ONE column as "3 × 1 Box" so it cannot be misread', () => {
  render(<BillView bill={bill} />)
  const row = screen.getByText('Sky shot 10 Pcs').closest('tr')!
  expect([...row.querySelectorAll('td')].map(td => td.textContent)).toEqual(['1', 'Sky shot 10 Pcs', '3 × 1 Box', '300.00', '900.00'])
})
it('formats paise properly', () => { expect(formatINR(4575.5)).toBe('₹4,575.50'); expect(formatINR(9151)).toBe('₹9,151') })

it('labels the number as Est No and shows the city', () => {
  render(<BillView bill={bill} />)
  expect(screen.getByText(/Est No/)).toBeInTheDocument(); expect(screen.queryByText(/Bill No/)).toBeNull()
  expect(screen.getByText('Ravi, Madurai')).toBeInTheDocument()
})

it('prints the address but NEVER the introducer', () => {
  const { container } = render(<BillView bill={{ ...bill, customerAddress: '12, Car Street', introducer: 'Murugan' }} />)
  expect(screen.getByText('Address: 12, Car Street')).toBeInTheDocument()
  expect(container).not.toHaveTextContent('Murugan')
})

it('labels the line counter as Sl.No on the printout', () => {
  render(<BillView bill={bill} />)
  expect(screen.getByRole('columnheader', { name: 'Sl.No' })).toBeInTheDocument()
})
