import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGetGradingEntriesQuery } from '@/services/api/grading-api';
import { useGetStaffQuery, useResetStaffPasswordMutation } from '@/services/api/staff-api';
import { PasswordDialog } from '../account/PasswordDialog';
import { SuccessToast } from '../feedback/SuccessToast';
import { TablePagination } from '../table/TablePagination';
export const StaffDetailPage = () => {
  const { id = '' } = useParams();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const { data: staff, isLoading } = useGetStaffQuery(id);
  const [resetPassword, resetState] = useResetStaffPasswordMutation();
  const [showReset, setShowReset] = useState(false);
  const [toast, setToast] = useState('');
  const closeToast = useCallback(() => setToast(''), []);
  const { data: entries } = useGetGradingEntriesQuery(
    { staffId: id, status: 'all', page, pageSize },
    { skip: !id },
  );
  if (isLoading) return <div className="card">Loading staff…</div>;
  if (!staff) return <div className="card text-red-700">Staff member could not be loaded.</div>;
  return (
    <div className="mx-auto max-w-6xl">
      <Link to="/admin/staff" className="font-semibold text-brand-800 hover:underline">
        ← Back to staff
      </Link>
      <section className="card mt-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="card-label">Staff account</p>
            <h1 className="mt-2 text-3xl font-bold">{staff.name}</h1>
            <p className="mt-2 text-brand-800">{staff.mobile}</p>
          </div>
          <button type="button" className="secondary-button" onClick={() => setShowReset(true)}>
            Reset password
          </button>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="card-label">Total entries</p>
            <p className="mt-1 text-2xl font-bold">{staff.entryCount}</p>
          </div>
          <div>
            <p className="card-label">Payments recorded</p>
            <p className="mt-1 text-2xl font-bold">₹{staff.paymentRecordedTotal ?? '0.00'}</p>
          </div>
          <div>
            <p className="card-label">Collected during entries</p>
            <p className="mt-1 text-2xl font-bold">₹{staff.entryPaidTotal ?? '0.00'}</p>
          </div>
          <div>
            <p className="card-label">Outstanding dues</p>
            <p className="mt-1 text-2xl font-bold">₹{staff.entryDueTotal ?? '0.00'}</p>
          </div>
          <div>
            <p className="card-label">Status</p>
            <p className="mt-1 font-bold">{staff.isActive ? 'Active' : 'Inactive'}</p>
          </div>
        </div>
      </section>
      {showReset && (
        <PasswordDialog
          title={`Reset password for ${staff.name}`}
          description="Set a new password and share it with the staff member. They will be signed out on every device and must sign in with the new password."
          requireCurrent={false}
          submitLabel="Reset password"
          isLoading={resetState.isLoading}
          onCancel={() => setShowReset(false)}
          onSubmit={async ({ newPassword }) => {
            await resetPassword({ id: staff.id, newPassword }).unwrap();
            setShowReset(false);
            setToast(`Password reset for ${staff.name}`);
          }}
        />
      )}
      <SuccessToast message={toast} onClose={closeToast} />
      <h2 className="mt-7 text-xl font-bold">Entry history</h2>
      <div className="table-panel mt-3">
        <table className="data-table min-w-[700px]">
          <thead>
            <tr>
              <th className="p-4">Entry</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Crop</th>
              <th className="p-4">Amount</th>
              <th className="p-4">Paid / Due</th>
            </tr>
          </thead>
          <tbody>
            {entries?.gradingEntries.map((entry) => (
              <tr className="border-t" key={entry.id}>
                <td className="table-id">GR-{String(entry.entryNumber).padStart(6, '0')}</td>
                <td className="table-primary">
                  <Link className="hover:underline" to={`/customers/${entry.customer.id}`}>
                    {entry.customer.name}
                  </Link>
                </td>
                <td className="p-4">{entry.crop.name}</td>
                <td className="table-money">₹{entry.calculatedAmount}</td>
                <td className="p-4">
                  <span className="font-semibold text-emerald-700">₹{entry.paidAmount}</span>
                  {' / '}
                  <span className="table-due">₹{entry.dueAmount}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={entries?.pagination.total ?? 0}
          totalPages={entries?.pagination.totalPages ?? 0}
          onPageChange={setPage}
          onPageSizeChange={(value) => {
            setPageSize(value);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
};
