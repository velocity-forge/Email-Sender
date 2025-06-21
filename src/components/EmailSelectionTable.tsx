import React, { useState, useEffect, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';
import * as Select from '@radix-ui/react-select';
import * as Checkbox from '@radix-ui/react-checkbox';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';

interface ScrapedEmail {
  id: number;
  email: string;
  name: string;
  location: string;
  skills: string;
  search_location: string;
  page: number;
  profile_url: string;
  scraped_at: string;
  created_at: string;
}

interface EmailSelectionTableProps {
  selectedEmails: string[];
  onSelectionChange: (emails: string[]) => void;
}

const EmailSelectionTable: React.FC<EmailSelectionTableProps> = ({
  selectedEmails,
  onSelectionChange,
}) => {
  const [emails, setEmails] = useState<ScrapedEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalFilter, setGlobalFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [locations, setLocations] = useState<string[]>([]);

  const columnHelper = createColumnHelper<ScrapedEmail>();

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'select',
        header: ({ table }) => (
          <Checkbox.Root
            className="flex h-4 w-4 items-center justify-center rounded border border-secondary-300 bg-white data-[state=checked]:bg-primary-600 data-[state=checked]:border-primary-600"
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          >
            <Checkbox.Indicator>
              <svg className="h-3 w-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </Checkbox.Indicator>
          </Checkbox.Root>
        ),
        cell: ({ row }) => (
          <Checkbox.Root
            className="flex h-4 w-4 items-center justify-center rounded border border-secondary-300 bg-white data-[state=checked]:bg-primary-600 data-[state=checked]:border-primary-600"
            checked={row.getIsSelected()}
            onCheckedChange={(value) => {
              row.toggleSelected(!!value);
              const email = row.original.email;
              if (value) {
                onSelectionChange([...selectedEmails, email]);
              } else {
                onSelectionChange(selectedEmails.filter(e => e !== email));
              }
            }}
          >
            <Checkbox.Indicator>
              <svg className="h-3 w-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </Checkbox.Indicator>
          </Checkbox.Root>
        ),
      }),
      columnHelper.accessor('email', {
        header: 'Email',
        cell: (info) => (
          <div className="font-medium text-secondary-900">{info.getValue()}</div>
        ),
      }),
      columnHelper.accessor('name', {
        header: 'Name',
        cell: (info) => (
          <div className="text-secondary-700">{info.getValue() || 'N/A'}</div>
        ),
      }),
      columnHelper.accessor('location', {
        header: 'Location',
        cell: (info) => (
          <div className="text-secondary-700">{info.getValue() || 'N/A'}</div>
        ),
      }),
      columnHelper.accessor('search_location', {
        header: 'Search Location',
        cell: (info) => (
          <div className="text-secondary-700">{info.getValue() || 'N/A'}</div>
        ),
      }),
      columnHelper.accessor('created_at', {
        header: 'Scraped Date',
        cell: (info) => (
          <div className="text-secondary-700">
            {format(new Date(info.getValue()), 'MMM d, yyyy')}
          </div>
        ),
      }),
    ],
    [selectedEmails, onSelectionChange]
  );

  useEffect(() => {
    fetchEmails();
  }, []);

  const fetchEmails = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:3000/api/scraped-emails?limit=1000');
      const data = await response.json();
      if (data.success) {
        setEmails(data.emails);
        // Extract unique locations
        const uniqueLocations = [...new Set(data.emails.map((email: ScrapedEmail) => email.search_location).filter(Boolean))] as string[];
        setLocations(uniqueLocations);
      }
    } catch (error) {
      console.error('Error fetching emails:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = useMemo(() => {
    let filtered = emails;

    // Global filter
    if (globalFilter) {
      filtered = filtered.filter(
        (email) =>
          email.email.toLowerCase().includes(globalFilter.toLowerCase()) ||
          (email.name && email.name.toLowerCase().includes(globalFilter.toLowerCase())) ||
          (email.location && email.location.toLowerCase().includes(globalFilter.toLowerCase()))
      );
    }

    // Location filter
    if (locationFilter && locationFilter !== 'all') {
      filtered = filtered.filter(
        (email) => email.search_location === locationFilter
      );
    }

    // Date filter
    if (dateFilter !== 'all') {
      const now = new Date();
      let startDate: Date;
      let endDate: Date;

      switch (dateFilter) {
        case 'today':
          startDate = startOfDay(now);
          endDate = endOfDay(now);
          break;
        case 'yesterday':
          startDate = startOfDay(subDays(now, 1));
          endDate = endOfDay(subDays(now, 1));
          break;
        case 'week':
          startDate = startOfDay(subDays(now, 7));
          endDate = endOfDay(now);
          break;
        case 'month':
          startDate = startOfDay(subDays(now, 30));
          endDate = endOfDay(now);
          break;
        default:
          return filtered;
      }

      filtered = filtered.filter(
        (email) => {
          const emailDate = new Date(email.created_at);
          return emailDate >= startDate && emailDate <= endDate;
        }
      );
    }

    return filtered;
  }, [emails, globalFilter, locationFilter, dateFilter]);

  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: {
      globalFilter,
    },
    onGlobalFilterChange: setGlobalFilter,
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-secondary-600">Loading emails...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

        {/* Location Filter */}
        <div>
          <Select.Root value={locationFilter} onValueChange={setLocationFilter}>
            <Select.Trigger className="input-field flex items-center justify-between">
              <Select.Value placeholder="All locations" />
              <Select.Icon>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content className="bg-white border border-secondary-200 rounded-md shadow-lg">
                <Select.Viewport className="p-1">
                  <Select.Item
                    value="all"
                    className="relative flex items-center px-8 py-2 text-sm text-secondary-700 hover:bg-secondary-100 rounded cursor-pointer"
                  >
                    <Select.ItemText>All locations</Select.ItemText>
                  </Select.Item>
                  {locations.map((location) => (
                    <Select.Item
                      key={location}
                      value={location}
                      className="relative flex items-center px-8 py-2 text-sm text-secondary-700 hover:bg-secondary-100 rounded cursor-pointer"
                    >
                      <Select.ItemText>{location}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>

        {/* Date Filter */}
        <div>
          <Select.Root value={dateFilter} onValueChange={setDateFilter}>
            <Select.Trigger className="input-field flex items-center justify-between">
              <Select.Value placeholder="All dates" />
              <Select.Icon>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content className="bg-white border border-secondary-200 rounded-md shadow-lg">
                <Select.Viewport className="p-1">
                  <Select.Item
                    value="all"
                    className="relative flex items-center px-8 py-2 text-sm text-secondary-700 hover:bg-secondary-100 rounded cursor-pointer"
                  >
                    <Select.ItemText>All dates</Select.ItemText>
                  </Select.Item>
                  <Select.Item
                    value="today"
                    className="relative flex items-center px-8 py-2 text-sm text-secondary-700 hover:bg-secondary-100 rounded cursor-pointer"
                  >
                    <Select.ItemText>Today</Select.ItemText>
                  </Select.Item>
                  <Select.Item
                    value="yesterday"
                    className="relative flex items-center px-8 py-2 text-sm text-secondary-700 hover:bg-secondary-100 rounded cursor-pointer"
                  >
                    <Select.ItemText>Yesterday</Select.ItemText>
                  </Select.Item>
                  <Select.Item
                    value="week"
                    className="relative flex items-center px-8 py-2 text-sm text-secondary-700 hover:bg-secondary-100 rounded cursor-pointer"
                  >
                    <Select.ItemText>Last 7 days</Select.ItemText>
                  </Select.Item>
                  <Select.Item
                    value="month"
                    className="relative flex items-center px-8 py-2 text-sm text-secondary-700 hover:bg-secondary-100 rounded cursor-pointer"
                  >
                    <Select.ItemText>Last 30 days</Select.ItemText>
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-secondary-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-secondary-200">
            <thead className="bg-secondary-50">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="bg-white divide-y divide-secondary-200">
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-secondary-50">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-6 py-4 whitespace-nowrap">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="bg-white px-4 py-3 border-t border-secondary-200 sm:px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
                className="btn-secondary disabled:opacity-50"
              >
                {'<<'}
              </button>
              <button
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="btn-secondary disabled:opacity-50"
              >
                {'<'}
              </button>
              <button
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="btn-secondary disabled:opacity-50"
              >
                {'>'}
              </button>
              <button
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
                className="btn-secondary disabled:opacity-50"
              >
                {'>>'}
              </button>
            </div>
            <div className="flex items-center space-x-2">
              <select
                value={table.getState().pagination.pageSize}
                onChange={(e) => {
                  table.setPageSize(Number(e.target.value));
                }}
                className="input-field"
              >
                {[10, 20, 30, 40, 50].map((pageSize) => (
                  <option key={pageSize} value={pageSize}>
                    Show {pageSize}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Results Summary */}
      <div className="text-sm text-secondary-600">
        Showing {filteredData.length} of {emails.length} total emails
        {selectedEmails.length > 0 && ` • ${selectedEmails.length} selected`}
      </div>
    </div>
  );
};

export default EmailSelectionTable; 