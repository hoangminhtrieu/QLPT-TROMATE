import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import HomePage from '../pages/HomePage'

vi.mock('../services/authContext', () => ({
  useAuth: () => ({ user: null }),
}))

function renderHome(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('Homepage Marketplace preview', () => {
  it('shows the unavailable state and links to the existing auth pages', () => {
    renderHome()
    expect(screen.getByRole('status')).toHaveTextContent('Tin đăng công khai chưa khả dụng')
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Đăng ký' })).toHaveAttribute('href', '/signup')
  })

  it('opens desktop disclosures by click, links to real sections, and closes on Escape', () => {
    renderHome()
    const trigger = screen.getByRole('button', { name: 'Tìm phòng' })
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const studio = screen.getByRole('link', { name: 'Studio khép kín' })
    expect(studio).toHaveAttribute('href', '/#studio')
    expect(document.getElementById('studio')).toBeInTheDocument()
    studio.focus()
    fireEvent.keyDown(studio, { key: 'Escape' })
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Studio khép kín' })).not.toBeInTheDocument()
  })

  it('shows hero criteria in the status section when submitted', () => {
    renderHome()
    fireEvent.change(screen.getByLabelText('Địa điểm'), { target: { value: '  Tân Bình  ' } })
    fireEvent.change(screen.getByLabelText('Giá thuê / tháng'), { target: { value: 'Dưới 3 triệu' } })
    fireEvent.change(screen.getByLabelText('Loại phòng'), { target: { value: 'Studio' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Xem tiêu chí tìm phòng' }))
    expect(screen.getByRole('status')).toHaveTextContent('Tiêu chí đã nhập · Tân Bình · Dưới 3 triệu · Studio')
    expect(screen.getByRole('heading', { name: 'Tìm phòng trọ' })).toHaveFocus()
  })

  it('reads shared criteria and updates them on mobile quick search', () => {
    renderHome('/?q=Qu%E1%BA%ADn+1&price=D%C6%B0%E1%BB%9Bi+3+tri%E1%BB%87u#featured-rooms')
    expect(screen.getByRole('status')).toHaveTextContent('Tiêu chí đã nhập · Quận 1 · Dưới 3 triệu')

    const mobileMenu = screen.getByRole('button', { name: 'Menu' })
    fireEvent.click(mobileMenu)
    const mobileNav = document.getElementById('mobile-navigation')!
    const input = mobileNav.querySelector('input')!
    fireEvent.change(input, { target: { value: 'Bình Thạnh & Studio' } })
    fireEvent.submit(input.form!)
    expect(mobileMenu).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('status')).toHaveTextContent('Tiêu chí đã nhập · Bình Thạnh & Studio')
    expect(screen.getByRole('status')).not.toHaveTextContent('Dưới 3 triệu')
  })
})
