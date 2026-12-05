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

it('cursor lands in the quantity box; typing replaces it; + / − adjust; Enter returns to search', async () => {
  render(<Billing />)
  const search = await pick('1', /Kuruvi/)                         // S.No 1: 2¾" Kuruvi Crackers, ₹23
  const qty = await screen.findByLabelText(/Quantity for 2¾/)
  await waitFor(() => expect(qty).toHaveFocus())
  expect(qty).toHaveValue('1')
  await userEvent.keyboard('5'); expect(qty).toHaveValue('5')       // typed number replaces the selected 1
  await userEvent.keyboard('+'); expect(qty).toHaveValue('6')
  await userEvent.keyboard('--'); expect(qty).toHaveValue('4')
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

it('customer details come first: Enter moves name -> phone -> city -> product search', async () => {
  render(<Billing />)
  const name = screen.getByLabelText('Customer name'), search = screen.getByLabelText('Search product to add')
  expect(name).toHaveFocus()
  expect(name.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()   // customer block is above the items
  await userEvent.keyboard('sankar{Enter}'); expect(screen.getByLabelText('Customer phone')).toHaveFocus()
  await userEvent.keyboard('98765{Enter}'); expect(screen.getByLabelText('Customer city')).toHaveFocus()
  await userEvent.keyboard('Sivakasi{Enter}'); expect(screen.getByLabelText('Customer address')).toHaveFocus()
  await userEvent.keyboard('12, Car Street{Enter}'); expect(screen.getByLabelText('Introducer')).toHaveFocus()
  await userEvent.keyboard('Murugan{Enter}'); expect(search).toHaveFocus()
  expect(name).toHaveValue('sankar')
})

it('the next-item search sits below the rows, and the cursor returns there after each quantity', async () => {
  render(<Billing />)
  await pick('1', /Kuruvi/)
  await waitFor(() => expect(screen.getByLabelText(/Quantity for 2¾/)).toHaveFocus())
  await userEvent.keyboard('3{Enter}')
  await pick('2', /Lakshmi/)
  const qty2 = await screen.findByLabelText(/Quantity for 3½/)
  await waitFor(() => expect(qty2).toHaveFocus())
  await userEvent.keyboard('2{Enter}')
  const search = screen.getByLabelText('Search product to add')
  expect(search).toHaveFocus()
  expect(qty2.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()   // search is after the last row
  expect(search).toHaveAttribute('placeholder', expect.stringMatching(/^Item 3:/))
})

it('introducer is saved and shown on screen, but is outside the printed estimate; address is printed', async () => {
  render(<Billing />)
  await userEvent.type(screen.getByLabelText('Customer name'), 'Sankar')
  await userEvent.type(screen.getByLabelText('Customer address'), '12, Car Street')
  await userEvent.type(screen.getByLabelText('Introducer'), 'Murugan')
  await pick('1', /Kuruvi/)
  await userEvent.click(screen.getByText('Save bill'))
  const printArea = (await screen.findByText(/Est No/)).closest('.print-area')!
  expect(printArea).toHaveTextContent('Address: 12, Car Street')
  expect(printArea).not.toHaveTextContent('Murugan')
  const internal = screen.getByTestId('internal-info')
  expect(internal).toHaveTextContent('Introducer: Murugan')
  expect(internal).toHaveClass('no-print'); expect(printArea.contains(internal)).toBe(false)
  expect((await db.bills.toArray())[0]).toMatchObject({ customerAddress: '12, Car Street', introducer: 'Murugan' })
})

it('has Sl.No (line count) and Cd.No (price-list code) columns, and counts total items', async () => {
  render(<Billing />)
  const headers = screen.getAllByRole('columnheader').map(h => h.textContent)
  expect(headers.slice(0, 3)).toEqual(['Sl.No', 'Cd.No', 'Item'])
  await pick('9', /Chakkar|Chakakar/); await userEvent.keyboard('{Enter}')
  await pick('1', /Kuruvi/); await userEvent.keyboard('{Enter}')
  const rows = screen.getAllByRole('row').slice(1).map(r => [...r.querySelectorAll('td')].slice(0, 2).map(td => td.textContent))
  expect(rows).toEqual([['1', '9'], ['2', '1']])                       // Sl.No counts lines; Cd.No is the product code
  expect(screen.getByLabelText('Total items')).toHaveTextContent('Total items: 2')
})

describe('deleting a line with the Delete key', () => {
  async function threeLines() {
    render(<Billing />)
    for (const [sn, re] of [['1', /Kuruvi/], ['2', /Lakshmi/], ['9', /Chakkar|Chakakar/]] as const) {
      await pick(sn, re)
      await waitFor(() => expect(screen.getAllByLabelText(/^Quantity for/).at(-1)).toHaveFocus())   // wait like a user would
      await userEvent.keyboard('{Enter}')
    }
    expect(screen.getByLabelText('Total items')).toHaveTextContent('3')
  }
  const names = () => screen.getAllByRole('row').slice(1).map(r => r.querySelectorAll('td')[2].textContent)

  it('Delete in a Qty box removes that line, renumbers Sl.No, and moves to the next line', async () => {
    await threeLines()
    const qty2 = screen.getByLabelText(/Quantity for 3½/)
    await userEvent.click(qty2); await userEvent.keyboard('{Delete}')
    expect(names().some(n => n?.includes('3½'))).toBe(false)
    expect(screen.getByLabelText('Total items')).toHaveTextContent('2')
    expect(screen.getAllByRole('row').slice(1).map(r => r.querySelector('td')!.textContent)).toEqual(['1', '2'])
    await waitFor(() => expect(screen.getAllByLabelText(/^Quantity for/)[1]).toHaveFocus())   // the line that moved up
  })

  it('clicking a row (pointing at it) and pressing Delete removes it; last line removed -> cursor back to search', async () => {
    await threeLines()
    const row = screen.getByRole('row', { name: /Line 1:/ })
    row.focus(); await userEvent.keyboard('{Delete}')
    expect(names().some(n => n?.includes('Kuruvi'))).toBe(false)
    for (let left = 2; left > 0; left--) {
      screen.getAllByRole('row', { name: /^Line/ })[0].focus(); await userEvent.keyboard('{Delete}')
      await waitFor(() => expect(screen.queryAllByRole('row', { name: /^Line/ })).toHaveLength(left - 1))
    }
    await waitFor(() => expect(screen.getByLabelText('Search product to add')).toHaveFocus())
    expect(screen.getByLabelText('Total items')).toHaveTextContent('0')
  })

  it('Backspace still edits the quantity instead of deleting the line', async () => {
    await threeLines()
    const qty = screen.getByLabelText(/Quantity for 2¾/)
    await userEvent.click(qty); await userEvent.keyboard('{End}{Backspace}5')
    expect(qty).toHaveValue('5'); expect(screen.getByLabelText('Total items')).toHaveTextContent('3')
  })
})

describe('arrow keys move between items', () => {
  async function threeLines() {
    render(<Billing />)
    for (const [sn, re] of [['1', /Kuruvi/], ['2', /Lakshmi/], ['9', /Chakkar|Chakakar/]] as const) {
      await pick(sn, re)
      await waitFor(() => expect(screen.getAllByLabelText(/^Quantity for/).at(-1)).toHaveFocus())
      await userEvent.keyboard('{Enter}')
    }
    return screen.getAllByLabelText(/^Quantity for/)
  }

  it('↑ in the item search jumps to the LAST entered item, then ↑/↓ walk the rows; ↓ on the last row returns to search', async () => {
    const [q1, q2, q3] = await threeLines()
    const search = screen.getByLabelText('Search product to add')
    expect(search).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}'); expect(q3).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}'); expect(q2).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}'); expect(q1).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}'); expect(q1).toHaveFocus()           // stays on the first row
    await userEvent.keyboard('{ArrowDown}{ArrowDown}'); expect(q3).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}'); expect(search).toHaveFocus()
  })

  it('modify an earlier item: go up, type the new qty, Enter returns to search; arrows never change the qty', async () => {
    const [q1, , q3] = await threeLines()
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}'); expect(q1).toHaveFocus()
    await userEvent.keyboard('7{Enter}')
    expect(q1).toHaveValue('7'); expect(q3).toHaveValue('1')
    expect(screen.getByLabelText('Search product to add')).toHaveFocus()
  })

  it('↑/↓ in a Rate box move to the Rate of the previous/next item', async () => {
    await threeLines()
    const rates = screen.getAllByLabelText(/^Rate for/)
    await userEvent.click(rates[2]); await userEvent.keyboard('{ArrowUp}'); expect(rates[1]).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}'); expect(rates[2]).toHaveFocus()
  })

  it('↑ in an empty bill does nothing', async () => {
    render(<Billing />)
    const search = screen.getByLabelText('Search product to add')
    await userEvent.click(search); await userEvent.keyboard('{ArrowUp}'); expect(search).toHaveFocus()
  })
})

describe('keys work wherever a row is pointed (not only inside the Qty box)', () => {
  async function threeLines() {
    render(<Billing />)
    for (const [sn, re] of [['1', /Kuruvi/], ['2', /Lakshmi/], ['9', /Chakkar|Chakakar/]] as const) {
      await pick(sn, re)
      await waitFor(() => expect(screen.getAllByLabelText(/^Quantity for/).at(-1)).toHaveFocus())
      await userEvent.keyboard('{Enter}')
    }
    return { qtys: screen.getAllByLabelText(/^Quantity for/), rows: screen.getAllByRole('row', { name: /^Line/ }) }
  }

  it('clicked row: ↑/↓ move to the neighbour item, Enter starts editing its qty', async () => {
    const { qtys, rows } = await threeLines()
    await userEvent.click(screen.getByText('3½" Lakshmi Crackers')); expect(rows[1]).toHaveFocus()   // clicking the item name points the row
    await userEvent.keyboard('{ArrowUp}'); expect(qtys[0]).toHaveFocus()
    rows[1].focus(); await userEvent.keyboard('{ArrowDown}'); expect(qtys[2]).toHaveFocus()
    rows[1].focus(); await userEvent.keyboard('{Enter}'); expect(qtys[1]).toHaveFocus()
    await userEvent.keyboard('4{Enter}'); expect(qtys[1]).toHaveValue('4')
    expect(screen.getByLabelText('Search product to add')).toHaveFocus()
  })

  it('clicked row: + / − change its quantity', async () => {
    const { qtys, rows } = await threeLines()
    rows[0].focus(); await userEvent.keyboard('+++-'); expect(qtys[0]).toHaveValue('3')
  })

  it('after clicking the + button, the arrow keys and + / − still react', async () => {
    const { qtys } = await threeLines()
    const plus = screen.getByLabelText(/Increase quantity of 3½/)
    await userEvent.click(plus); expect(qtys[1]).toHaveValue('2'); expect(plus).toHaveFocus()
    await userEvent.keyboard('+'); expect(qtys[1]).toHaveValue('3')                    // + key on the focused button: once, not twice
    await userEvent.keyboard('{ArrowDown}'); expect(qtys[2]).toHaveFocus()
  })

  it('each key acts once when typing in the Qty box (no double moves)', async () => {
    const { qtys } = await threeLines()
    await userEvent.click(qtys[2]); await userEvent.keyboard('{ArrowUp}'); expect(qtys[1]).toHaveFocus()
    await userEvent.keyboard('+'); expect(qtys[1]).toHaveValue('2')
  })

  it('Enter on the Remove button still removes (normal click), Escape returns to search', async () => {
    const { rows } = await threeLines()
    const rm = screen.getByLabelText(/Remove 3½/); rm.focus(); await userEvent.keyboard('{Enter}')
    expect(screen.getAllByRole('row', { name: /^Line/ })).toHaveLength(2)
    rows[0].focus(); await userEvent.keyboard('{Escape}'); expect(screen.getByLabelText('Search product to add')).toHaveFocus()
  })
})
