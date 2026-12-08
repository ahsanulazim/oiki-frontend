import TakaSymbol from "@/components/ui/TakaSymbol";
import { formatVariantSummaryText } from "@/lib/variantUtils";
import OrderDataAccordion from "../OrderDataAccordion";

const OrderItems = ({ order }) => {
  return (
    <OrderDataAccordion
      title={"Order Items"}
      badgeColor={"badge-success"}
      badge={order.status}
    >
      <div className="collapse-content text-sm">
        <div className="flex flex-col gap-5">
          {(order.products || []).map((product, idx) => {
            const variantLabel = formatVariantSummaryText(product);
            const itemKey = `${product.productId || idx}-${product.variantKey || `${product.color || ""}-${product.size || ""}`}-${idx}`;
            return (
              <div className="flex items-center gap-5" key={itemKey}>
                <img
                  className="size-18 rounded-box object-cover shrink-0"
                  src={product.image || "/assets/oiki-logo.svg"}
                  alt={product.productName || "Product"}
                />
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm capitalize opacity-70">
                    {product.category}
                  </h3>
                  <h2 className="font-bold text-lg">{product.productName}</h2>
                  {variantLabel && (
                    <div className="text-xs opacity-70">{variantLabel}</div>
                  )}
                </div>
                <div className="flex justify-between gap-10 font-bold shrink-0">
                  <div>
                    {product.quantity} x <TakaSymbol />
                    {product.price}
                  </div>
                  <div>
                    <TakaSymbol />
                    {product.quantity * Number(product.price)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </OrderDataAccordion>
  );
};

export default OrderItems;
