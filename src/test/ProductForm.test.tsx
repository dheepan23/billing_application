import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProductForm, blankProduct } from '../components/ProductForm'

describe('ProductForm', () => {
  it('shows validation errors and does not save an invalid product', async () => {
    const onSave = vi.fn()
    render(<ProductForm initial={blankProduct()} categories={[]} onSave={onSave} onCancel={() => {}} />)
    await userEvent.click(screen.getByText('Save product'))
    expect(screen.getByText('Name is required')).toBeInTheDocument(); expect(onSave).not.toHaveBeenCalled()
  })
  it('saves a valid product', async () => {
    const onSave = vi.fn()
    render(<ProductForm initial={blankProduct()} categories={['A']} onSave={onSave} onCancel={() => {}} />)
    await userEvent.type(screen.getByLabelText('Product name'), 'Test Box'); await userEvent.type(screen.getByLabelText('Category'), 'A')
    await userEvent.click(screen.getByText('Save product'))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: 'Test Box', category: 'A', unit: 'BOX' }))
  })
})

describe('Cd.No in the price list', () => {
  it('saves a Cd.No, blank means none, and rejects 0 / decimals', async () => {
    const onSave = vi.fn()
    render(<ProductForm initial={blankProduct()} categories={['A']} onSave={onSave} onCancel={() => {}} />)
    await userEvent.type(screen.getByLabelText('Product name'), 'Gift Box'); await userEvent.type(screen.getByLabelText('Category'), 'A')
    await userEvent.type(screen.getByLabelText(/^Cd\.No \(optional\)/), '1.5')
    await userEvent.click(screen.getByText('Save product'))
    expect(screen.getByText(/Cd.No must be a whole number/)).toBeInTheDocument(); expect(onSave).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText(/^Cd\.No \(optional\)/)); await userEvent.type(screen.getByLabelText(/^Cd\.No \(optional\)/), '200')
    await userEvent.click(screen.getByText('Save product'))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ sourceSerial: 200 }))
  })
  it('shows the repo error (e.g. duplicate Cd.No) next to the field and stays open', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Cd.No 1 is already used by "Kuruvi".'))
    render(<ProductForm initial={blankProduct()} categories={['A']} onSave={onSave} onCancel={() => {}} />)
    await userEvent.type(screen.getByLabelText('Product name'), 'X'); await userEvent.type(screen.getByLabelText('Category'), 'A')
    await userEvent.type(screen.getByLabelText(/^Cd\.No \(optional\)/), '1')
    await userEvent.click(screen.getByText('Save product'))
    expect(await screen.findByText(/already used by "Kuruvi"/)).toBeInTheDocument()
  })
})
