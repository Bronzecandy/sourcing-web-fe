import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Lightbulb, Loader2, RefreshCw } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";
import { btnGhost, btnPrimary } from "@/lib/button-classes";
import { testerApi } from "@/tester/api";
import type { CampaignGameOption } from "@/tester/types";
import { testGameAdminApi } from "../api";
import type { GameSuggestion, SuggestionSource } from "../types";

const SOURCES: Array<{ key: SuggestionSource | "all"; label: string }> = [
  { key: "all", label: "Tất cả" },
  { key: "radar", label: "Radar" },
  { key: "potential", label: "Potential" },
  { key: "ai", label: "AI analysis" },
  { key: "deep_research", label: "Deep Research" },
];

const CHIP: Record<GameSuggestion["reasons"][number]["source"], string> = {
  radar: "border-violet-200 bg-violet-50 text-violet-800",
  potential: "border-sky-200 bg-sky-50 text-sky-800",
  ai: "border-emerald-200 bg-emerald-50 text-emerald-800",
  deep_research: "border-amber-200 bg-amber-50 text-amber-900",
  history: "border-border bg-muted text-muted-foreground",
};

const COLLAPSED = 6;

/** Gợi ý game nên tạo task test (Radar + Potential + AI analysis + Deep Research); "Chọn" tự điền như chọn trên TapTap. */
export default function GameSuggestions({ pickedAppId, onPick }: { pickedAppId: string; onPick: (g: CampaignGameOption) => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(true);
  const [source, setSource] = useState<SuggestionSource | "all">("all");
  const [expanded, setExpanded] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const query = useQuery({ queryKey: ["testgame-game-suggestions"], queryFn: () => testGameAdminApi.gameSuggestions(), staleTime: 5 * 60_000 });

  const items = (query.data?.items ?? []).filter((g) => source === "all" || g.sources.includes(source));
  const shown = expanded ? items : items.slice(0, COLLAPSED);

  const pick = async (g: GameSuggestion) => {
    setPicking(g.appId);
    try {
      const options = await testerApi.adminTapTapSearch(String(g.appId));
      const hit = options.find((o) => o.id === g.appId) ?? options[0];
      if (!hit) throw new Error("Không tìm thấy game trên TapTap");
      onPick(hit);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không tải được thông tin game");
    } finally {
      setPicking(null);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      queryClient.setQueryData(["testgame-game-suggestions"], await testGameAdminApi.gameSuggestions(true));
    } catch {
      toast.error("Không tải lại được gợi ý");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section className="rounded-xl border border-border">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-4 py-3 text-left">
        <Lightbulb className="h-4 w-4 text-amber-500" />
        <span className="text-sm font-semibold">Gợi ý game nên test</span>
        {query.data && <span className="text-xs text-muted-foreground">{query.data.items.length} game</span>}
        <ChevronDown className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-border px-4 pb-4 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SOURCES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSource(s.key)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium",
                  source === s.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted",
                )}
              >
                {s.label}
              </button>
            ))}
            <button type="button" disabled={refreshing} onClick={() => void refresh()} className={cn(btnGhost, "ml-auto px-2.5 py-1 text-xs")}>
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} /> Tính lại
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Cộng điểm từ Radar{query.data?.radarDate ? ` (kỳ ${query.data.radarDate})` : ""}, top 20 Potential
            {query.data?.potentialDate ? ` (${query.data.potentialDate})` : ""}, AI analysis và Deep Research 180 ngày gần nhất. Đã bỏ game đang có
            task test hoặc đã Drop sau test.
          </p>
          {query.isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : query.isError ? (
            <p className="text-sm text-destructive">Không tải được gợi ý.</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có game nào để gợi ý từ nguồn này.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {shown.map((g) => {
                const selected = pickedAppId === String(g.appId);
                return (
                  <li key={g.appId} className={cn("flex gap-3 p-3", selected && "bg-primary/5")}>
                    {g.iconUrl ? (
                      <img src={g.iconUrl} alt="" referrerPolicy="no-referrer" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="h-10 w-10 shrink-0 rounded-lg bg-muted" />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium">{g.titleEn || g.title}</span>
                        {g.titleEn && g.titleEn !== g.title && <span className="text-xs text-muted-foreground">{g.title}</span>}
                        <span className="text-xs text-muted-foreground">#{g.appId}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {g.reasons.map((r, i) => {
                          const text = `${r.label}${r.points ? ` ${r.points > 0 ? "+" : ""}${r.points}` : ""}`;
                          const cls = cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", CHIP[r.source]);
                          return r.href ? (
                            <a key={i} href={r.href} target="_blank" rel="noreferrer" className={cn(cls, "hover:underline")}>
                              {text}
                            </a>
                          ) : (
                            <span key={i} className={cls}>
                              {text}
                            </span>
                          );
                        })}
                      </div>
                      {g.note && <p className="line-clamp-2 text-xs text-muted-foreground">{g.note}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-sm font-bold tabular-nums">{g.score}</span>
                      <button
                        type="button"
                        disabled={picking !== null || selected}
                        onClick={() => void pick(g)}
                        className={cn(btnPrimary, "px-3 py-1 text-xs")}
                      >
                        {picking === g.appId && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {selected ? "Đã chọn" : "Chọn"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {items.length > COLLAPSED && (
            <button type="button" onClick={() => setExpanded((v) => !v)} className={cn(btnGhost, "w-full justify-center py-1.5 text-xs")}>
              {expanded ? "Thu gọn" : `Xem thêm ${items.length - COLLAPSED} game`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
