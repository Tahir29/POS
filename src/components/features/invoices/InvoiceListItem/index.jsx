'use client';

import { UserCheck, Store, Phone, Mail } from 'lucide-react';
import DocumentCard from '@/components/shared/DocumentCard';
import PhoneLink from '@/components/shared/PhoneLink';

/**
 * @param {{
 *   invoice: {
 *     customerName, customerEmail, customerMobile,
 *     itemName, totalAmount,
 *     raw: { document_no, document_date, location_name, company_name }
 *   },
 *   onSelect: () => void,
 * }} props
 */
export default function InvoiceListItem({ invoice, onSelect }) {
  const {
    customerName,
    customerEmail,
    customerMobile,
    totalAmount,
    raw,
  } = invoice;

  const invoiceNo = raw?.document_no;
  const invoiceDate = raw?.document_date;
  const storeName = raw?.location_name ?? raw?.company_name;
  const jcName = invoice.salesPersonName ?? raw?.employee_name ?? null;

  return (
    <DocumentCard
      onSelect={onSelect}
      docNo={invoiceNo || 'Invoice'}
      customerName={customerName}
      date={invoiceDate}
      meta={[
        customerMobile && { icon: Phone, text: <PhoneLink phone={customerMobile} className="truncate" /> },
        customerEmail && { icon: Mail, text: customerEmail },
        storeName && { icon: Store, text: storeName },
        jcName && { icon: UserCheck, text: `JC: ${jcName}` },
      ]}
      amountLabel="Invoice value"
      amount={totalAmount}
    />
  );
}
