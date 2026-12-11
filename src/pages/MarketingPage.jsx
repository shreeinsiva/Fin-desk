import Layout from '../components/Layout.jsx';
import MarketingTable from '../components/tables/MarketingTable.jsx';

export default function MarketingPage() {
  return (
    <Layout
      title="Marketing Users"
      subtitle="Customer directory for outreach and campaign segmentation."
    >
      <MarketingTable />
    </Layout>
  );
}
