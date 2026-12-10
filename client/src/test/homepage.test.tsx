import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import HomePage from '../pages/HomePage'
import FindRoomsPage from '../pages/FindRoomsPage'

vi.mock('../services/authContext', () => ({
  useAuth: () => ({ user: null }),
}))

vi.mock('../services/postApi', async () => {
  const actual = await vi.importActual<typeof import('../services/postApi')>('../services/postApi')
  return {
    ...actual,
    fetchPublicPosts: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 12,
      hasMore: false,
      nextCursor: null,
    }),
  }
})

function renderHome(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tim-phong" element={<FindRoomsPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Homepage Marketplace preview', () => {
  it('shows honest live empty state when no published listings exist and links to auth pages', async () => {
    renderHome()
    await waitFor(() => {
      expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent('Chưa có tin đăng công khai nào')
    })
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

  it('routes hero search criteria to /tim-phong filters', async () => {
    renderHome()
    fireEvent.change(screen.getByLabelText('Địa điểm'), { target: { value: '  Tân Bình  ' } })
    fireEvent.change(screen.getByLabelText('Giá thuê / tháng'), { target: { value: 'Dưới 3 triệu' } })
    fireEvent.change(screen.getByLabelText('Loại phòng'), { target: { value: 'Studio' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Xem tiêu chí tìm phòng' }))
    expect(screen.getByLabelText('Khu vực')).toHaveValue('Tân Bình')
    expect(screen.getByLabelText('Giá thuê / tháng')).toHaveValue('Dưới 3 triệu')
    expect(screen.getByLabelText('Loại phòng')).toHaveValue('Studio')
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Tìm phòng trọ/i })).toHaveFocus()
    })
  })

  it('reads legacy homepage criteria and routes quick search to the public filters', async () => {
    renderHome('/?q=Qu%E1%BA%ADn+1&price=D%C6%B0%E1%BB%9Bi+3+tri%E1%BB%87u#featured-rooms')
    await waitFor(() => {
      expect(screen.getByText(/Tiêu chí đã nhập · Quận 1 · Dưới 3 triệu/)).toBeInTheDocument()
    })

    const mobileMenu = screen.getByRole('button', { name: 'Menu' })
    fireEvent.click(mobileMenu)
    const mobileNav = document.getElementById('mobile-navigation')!
    const input = mobileNav.querySelector('input')!
    fireEvent.change(input, { target: { value: 'Bình Thạnh & Studio' } })
    fireEvent.submit(input.form!)
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByLabelText('Từ khóa')).toHaveValue('Bình Thạnh & Studio')
    expect(screen.getByLabelText('Giá thuê / tháng')).toHaveValue('')
    await waitFor(() => {
      expect(screen.getByText('Chưa có tin đăng phù hợp')).toBeInTheDocument()
    })
  })

  it('applies five criteria, removes one, and clears drafts with the reset button', async () => {
    renderHome('/tim-phong?price=Tr%C3%AAn+8+tri%E1%BB%87u')
    fireEvent.change(screen.getByLabelText('Từ khóa'), { target: { value: '  Có gác  ' } })
    fireEvent.change(screen.getByLabelText('Khu vực'), { target: { value: 'Quận 3' } })
    fireEvent.change(screen.getByLabelText('Diện tích'), { target: { value: '20 - 35 m²' } })
    fireEvent.change(screen.getByLabelText('Loại phòng'), { target: { value: 'Studio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }))

    expect(screen.getByRole('list', { name: 'Tiêu chí đã chọn' }).children).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: /Bỏ tiêu chí Diện tích/ }))
    expect(screen.getByLabelText('Diện tích')).toHaveValue('')
    expect(screen.getByLabelText('Từ khóa')).toHaveValue('Có gác')

    fireEvent.change(screen.getByLabelText('Khu vực'), { target: { value: 'Giá trị chưa áp dụng' } })
    fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
    expect(screen.queryByRole('list', { name: 'Tiêu chí đã chọn' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Khu vực')).toHaveValue('')
    await waitFor(() => {
      expect(screen.getByText('Chưa có tin đăng phù hợp')).toBeInTheDocument()
    })
  })
})
