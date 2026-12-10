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
    <MemoryRouter initialEntries={['/houses/4/rooms']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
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
