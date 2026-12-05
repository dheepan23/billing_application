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
