import TransfersTable from "../../components/transferstable";
import "../../styles/table.css";

export default function PriceChangesPage() {
    return (
        <div className="transfers-grid">
            <div className="transfers-column">
                <TransfersTable endpoint="/price-changes/" title="Price Rises" direction="rises" />
            </div>
            <div className="transfers-column">
                <TransfersTable endpoint="/price-changes/" title="Price Falls" direction="falls" />
            </div>
        </div>
    );
}
