import Layout from '../components/Layout.jsx';
import OperationsTable from '../components/tables/OperationsTable.jsx';

export default function OperationsPage() {
  return (
    <Layout
      title="Operations — KYC Verification"
      subtitle="Customer identity records with masked Aadhaar and PAN numbers."
    >
      <OperationsTable />
    </Layout>
  );
}
