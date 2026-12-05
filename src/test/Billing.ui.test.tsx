import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { saveBill } from '../db/billRepo'
import { seedCatalogueOnce } from '../db/productRepo'
import Billing from '../pages/Billing'
import Bills from '../pages/Bills'

beforeEach(async () => { await Promise.all(db.tables.map(t => t.clear())); await seedCatalogueOnce() })

async function pick(serial: string, text: RegExp) {
  const search = screen.getByLabelText('Search product to add')
  await waitFor(async () => { await userEvent.clear(search); await userEvent.type(search, serial); expect(await screen.findAllByText(text)).not.toHaveLength(0) })
  await userEvent.keyboard('{Enter}')
  return search
}

it('cursor lands in the quantity box; typing replaces it; arrows adjust; Enter returns to search', async () => {
  render(<Billing />)
  const search = await pick('1', /Kuruvi/)                         // S.No 1: 2¾" Kuruvi Crackers, ₹23
  const qty = await screen.findByLabelText(/Quantity for 2¾/)
  await waitFor(() => expect(qty).toHaveFocus())
  expect(qty).toHaveValue('1')
  await userEvent.keyboard('5'); expect(qty).toHaveValue('5')       // typed number replaces the selected 1
  await userEvent.keyboard('{ArrowUp}'); expect(qty).toHaveValue('6')
  await userEvent.keyboard('{ArrowDown}{ArrowDown}'); expect(qty).toHaveValue('4')
  await userEvent.keyboard('{Enter}'); expect(search).toHaveFocus()
})

it('+/- buttons never go below 1, and discount is a percentage', async () => {
  render(<Billing />)
  await pick('1', /Kuruvi/)
  const qty = await screen.findByLabelText(/Quantity for 2¾/)
  await userEvent.click(screen.getByLabelText(/Increase quantity/)); await userEvent.click(screen.getByLabelText(/Increase quantity/))
  expect(qty).toHaveValue('3')
  for (let i = 0; i < 4; i++) await userEvent.click(screen.getByLabelText(/Decrease quantity/))
  expect(qty).toHaveValue('1')
  await userEvent.click(screen.getByLabelText(/Increase quantity/))   // qty 2 -> 46
  await userEvent.type(screen.getByLabelText('Discount percent'), '10')
  expect(screen.getByLabelText('Total')).toHaveTextContent('₹41.40')
})

it('Billing has a City field', () => { render(<Billing />); expect(screen.getByLabelText('Customer city')).toBeInTheDocument() })

it('Replace customer on a saved estimate', async () => {
  const p = (await db.products.toArray())[0]
  await saveBill({ customerName: 'Ravi', customerPhone: '', customerCity: 'Madurai', discountPercent: 0,
    lines: [{ productId: p.id!, name: p.name, unit: p.unit, price: p.price, quantity: 2 }] })
  render(<Bills />)
  await userEvent.click(await screen.findByText('Replace customer'))
  await userEvent.type(screen.getByLabelText('New customer name'), 'Kumar')
  await userEvent.type(screen.getByLabelText('City (optional)'), 'Sivakasi')
  await userEvent.click(screen.getAllByText('Replace customer').at(-1)!)
  await waitFor(async () => expect((await db.bills.toArray())[0]).toMatchObject({ customerName: 'Kumar', customerCity: 'Sivakasi' }))
  expect(await screen.findByText('Kumar, Sivakasi')).toBeInTheDocument()   // updated estimate opens for printing
})
