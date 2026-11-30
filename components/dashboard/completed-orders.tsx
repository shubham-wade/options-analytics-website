import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatInr, formatIst, formatNumber, formatRupee, pnlClass } from "@/lib/format";
import type { OrderPnlBook } from "@/lib/kite/order-pnl";
import type { PublicPendingOrder } from "@/lib/kite/orders";

export function CompletedOrders({
  orders,
  book,
  connected,
}: {
  orders: PublicPendingOrder[] | null;
  book: OrderPnlBook | null;
  connected: boolean;
}) {
  return (
    <div>
      {!connected ? (
        <p className="text-sm text-muted-foreground">Connect Zerodha to see today’s completed orders.</p>
      ) : orders === null ? (
        <p className="text-sm text-muted-foreground">Loading today’s completed orders.</p>
      ) : orders.length === 0 ? (
        <p className="text-sm text-muted-foreground">No orders have completed today. Kite lists only the current trading day.</p>
      ) : (
        <Table>
          <TableCaption>
            Booked is the premium difference on the quantity this order closed. The oldest fill of that contract closes first, and a position carried overnight is the first lot. A cancelled or rejected order keeps the quantity that filled. An order that only opens has no booked P&L. Net is booked minus that order’s charges. The total also subtracts charges on orders that only opened.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Contract</TableHead>
              <TableHead>Side</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Filled</TableHead>
              <TableHead className="text-right">Average</TableHead>
              <TableHead className="text-right">Booked</TableHead>
              <TableHead className="text-right">Charges</TableHead>
              <TableHead className="text-right">Net</TableHead>
              <TableHead className="text-right">Limit</TableHead>
              <TableHead>Placed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => {
              const pnl = book?.byId.get(order.id);
              const filled = order.filledQuantity > 0 ? order.filledQuantity : order.quantity;
              return (
                <TableRow key={order.id}>
                  <TableCell>
                    <div className="font-medium">{order.symbol}</div>
                    <div className="text-xs text-muted-foreground">{order.exchange}</div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={
                        order.side === "BUY"
                          ? "border-emerald-600/40 text-emerald-700 dark:text-emerald-300"
                          : "border-rose-600/40 text-rose-700 dark:text-rose-300"
                      }
                    >
                      {order.side || "—"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div>{order.orderType === "MARKET" ? "Market" : order.orderType || "—"}</div>
                    {order.status === "CANCELLED" || order.status === "REJECTED" ? (
                      <div className="text-xs text-muted-foreground">{order.status === "CANCELLED" ? "Cancelled" : "Rejected"}</div>
                    ) : null}
                  </TableCell>
                  <TableCell>{order.product}</TableCell>
                  <TableCell className="text-right font-mono tabular">{formatNumber(order.quantity, 0)}</TableCell>
                  <TableCell className="text-right font-mono tabular">{formatNumber(order.filledQuantity, 0)}</TableCell>
                  <TableCell className="text-right font-mono tabular">{formatNumber(order.averagePrice)}</TableCell>
                  <TableCell className={`text-right font-mono tabular ${pnlClass(pnl?.booked)}`}>
                    <div>{formatInr(pnl?.booked)}</div>
                    {pnl && pnl.closedQuantity > 0 && pnl.closedQuantity < filled ? (
                      <div className="text-xs text-muted-foreground">{formatNumber(pnl.closedQuantity, 0)} closed</div>
                    ) : null}
                  </TableCell>
                  <TableCell className={`text-right font-mono tabular ${order.charges != null ? "text-rose-700 dark:text-rose-400" : ""}`}>
                    {formatRupee(order.charges)}
                  </TableCell>
                  <TableCell className={`text-right font-mono tabular ${pnlClass(pnl?.net)}`}>{formatInr(pnl?.net)}</TableCell>
                  <TableCell className="text-right font-mono tabular">
                    {order.orderType === "MARKET" ? "Mkt" : formatNumber(order.price)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatIst(order.placedAt)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          {book ? (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={7}>Total</TableCell>
                <TableCell className={`text-right font-mono tabular ${pnlClass(book.booked)}`}>{formatInr(book.booked)}</TableCell>
                <TableCell className="text-right font-mono tabular text-rose-700 dark:text-rose-400">
                  {formatRupee(book.charges)}
                  {book.chargesComplete ? "" : " partial"}
                </TableCell>
                <TableCell className={`text-right font-mono tabular ${pnlClass(book.net)}`}>{formatInr(book.net)}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      )}
    </div>
  );
}
