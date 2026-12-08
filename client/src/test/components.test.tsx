import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Button from '../components/Button'
import Card from '../components/Card'
import Spinner from '../components/Spinner'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'

describe('Button', () => {
  it('renders label', () => {
    render(<Button>Lưu</Button>)
    expect(screen.getByText('Lưu')).toBeInTheDocument()
  })

  it('renders disabled state', () => {
    render(<Button disabled>Lưu</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })
})

describe('Card', () => {
  it('renders children', () => {
    render(<Card>Nội dung</Card>)
    expect(screen.getByText('Nội dung')).toBeInTheDocument()
  })
})

describe('Spinner', () => {
  it('renders without crash', () => {
    const { container } = render(<Spinner />)
    expect(container.firstChild).toBeTruthy()
  })
})

describe('EmptyState', () => {
  it('renders message', () => {
    render(<EmptyState message="Chưa có dữ liệu" />)
    expect(screen.getByText('Chưa có dữ liệu')).toBeInTheDocument()
  })
})

describe('ErrorMessage', () => {
  it('renders error text', () => {
    render(<ErrorMessage message="Lỗi kết nối" />)
    expect(screen.getByText(/Lỗi kết nối/)).toBeInTheDocument()
  })
})
