import { fireEvent, render, screen } from '@testing-library/react'
import axios from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import OwnerRoomsPage from '../pages/OwnerRoomsPage'

vi.mock('../services/authContext', () => ({
  useAuth: () => ({ user: { roles: ['LANDLORD'] } }),
}))

afterEach(() => vi.restoreAllMocks())

function renderRooms() {
  return render(
    <MemoryRouter initialEntries={['/houses/4/rooms']}>
      <Routes><Route path="/houses/:id/rooms" element={<OwnerRoomsPage />} /></Routes>
    </MemoryRouter>,
  )
}

it('shows backend warnings and reloads the saved visibility state [US-037, US-040]', async () => {
  const room = {
    id: 7, roomNumber: 'P07', monthlyRent: 0, area: null, status: 'AVAILABLE',
    capacity: null, description: null, isHidden: false, missingListingFields: ['monthlyRent', 'area', 'photos'],
  }
  vi.spyOn(axios, 'get').mockImplementation(async () => ({
    data: { data: { id: 4, name: 'Khu trọ QA', rooms: [{ ...room }] } },
  }))
  const patch = vi.spyOn(axios, 'patch').mockImplementation(async () => {
    room.isHidden = true
    return { status: 204 }
  })

  const page = renderRooms()
  expect(await screen.findByText('Cần bổ sung giá thuê, diện tích, ảnh phòng trước khi đăng tin.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu ẩn' }))
  expect(await screen.findByRole('button', { name: 'Bỏ đánh dấu ẩn' })).toBeInTheDocument()
  expect(patch).toHaveBeenCalledWith('/api/v1/houses/4/rooms/7/visibility', { isHidden: true })

  page.unmount()
  room.missingListingFields = []
  renderRooms()
  expect(await screen.findByRole('heading', { name: 'Phòng P07' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Bỏ đánh dấu ẩn' })).toBeInTheDocument()
  expect(screen.queryByText(/Cần bổ sung/)).not.toBeInTheDocument()
})

it('allows landlord to edit missing room area in RoomEditor to complete US-040 fields', async () => {
  const room = {
    id: 8, roomNumber: 'P08', monthlyRent: 3200000, area: null, status: 'AVAILABLE',
    capacity: 2, description: null, isHidden: false, missingListingFields: ['area'],
  }
  vi.spyOn(axios, 'get').mockResolvedValue({
    data: { data: { id: 4, name: 'Khu trọ QA', rooms: [room] } },
  })
  const put = vi.spyOn(axios, 'put').mockResolvedValue({ status: 204 })

  renderRooms()
  expect(await screen.findByText('Cần bổ sung diện tích trước khi đăng tin.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Sửa' }))
  const areaInput = screen.getByLabelText('Diện tích (m²)')
  fireEvent.change(areaInput, { target: { value: '26' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu phòng' }))
  expect(put).toHaveBeenCalledWith('/api/v1/houses/4/rooms/8', {
    monthlyRent: 3200000,
    area: 26,
    description: null,
    capacity: 2,
  })
})
