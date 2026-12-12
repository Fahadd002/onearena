"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { useAuth } from '@/context/AuthContext';
import { toast } from "sonner";
import { Star, MessageSquare, Loader2, EyeOff, Eye, User, Clock } from "lucide-react";
import { PaginationMeta } from "@/types/api.type";
import { Badge } from "@/components/premium/Badge";
import { DataTable } from "@/components/premium/DataTable";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

type ReviewReply = {
  id: string;
  comment: string;
  createdAt: string;
  user: { id: string; name: string };
};

type Review = {
  id: string;
  rating: number;
  comment?: string | null;
  isHidden: boolean;
  createdAt: string;
  user: { id: string; name: string };
  turf: { id: string; name: string };
  replies: ReviewReply[];
};

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function RatingStars({ value, size = "h-3 w-3" }: { value: number; size?: string }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`${size} ${i < Math.round(value) ? "fill-yellow-400 text-yellow-400" : "text-border"}`}
          aria-hidden
        />
      ))}
    </div>
  );
}

export default function AdminReviewsPage() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  const [openReplyId, setOpenReplyId] = useState<string | null>(null);

  const { data: reviews = [], isLoading } = useQuery<Review[]>({
    queryKey: ["admin-reviews"],
    queryFn: async () => {
      const result = await httpClient.get<{ data: Review[]; meta: PaginationMeta }>(API_ENDPOINTS.marketplace.reviews);
      return result.data?.data ?? [];
    },
    enabled: !!session,
  });

  const totalReviews = reviews.length;
  const avgRating = totalReviews > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews : 0;
  const hiddenCount = reviews.filter((r) => r.isHidden).length;

  const hideMutation = useMutation({
    mutationFn: (reviewId: string) => httpClient.patch(`${API_ENDPOINTS.marketplace.reviewHide.replace(":reviewId", reviewId)}`, {}),
    onSuccess: () => {
      toast.success("Review hidden");
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
    },
    onError: () => toast.error("Failed to hide review"),
  });

  const unhideMutation = useMutation({
    mutationFn: (reviewId: string) => httpClient.patch(`${API_ENDPOINTS.marketplace.reviewUnhide.replace(":reviewId", reviewId)}`, {}),
    onSuccess: () => {
      toast.success("Review unhidden");
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
    },
    onError: () => toast.error("Failed to unhide review"),
  });

  const replyMutation = useMutation({
    mutationFn: ({ reviewId, comment }: { reviewId: string; comment: string }) =>
      httpClient.patch(`${API_ENDPOINTS.marketplace.reviewReply.replace(":reviewId", reviewId)}`, { comment }),
    onSuccess: (_data, variables) => {
      toast.success("Reply added");
      setReplyTexts((prev) => ({ ...prev, [variables.reviewId]: "" }));
      setOpenReplyId(null);
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
    },
    onError: () => toast.error("Failed to add reply"),
  });

  const handleReply = (reviewId: string) => {
    const comment = replyTexts[reviewId]?.trim();
    if (!comment) {
      toast.error("Please enter a reply");
      return;
    }
    replyMutation.mutate({ reviewId, comment });
  };

  const isPending = hideMutation.isPending || unhideMutation.isPending || replyMutation.isPending;
  const pendingId =
    hideMutation.variables ?? unhideMutation.variables ?? (replyMutation.variables as { reviewId?: string })?.reviewId;

  return (
    <section className="dashboard-section space-y-6">
      <Card className="surface-elevated">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <MessageSquare className="h-5 w-5 text-primary" aria-hidden />
            </div>
            <div>
              <CardTitle className="text-xl font-bold">Reviews</CardTitle>
              <p className="text-sm text-muted-foreground">Manage customer reviews for your turfs.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Badge variant={hiddenCount > 0 ? "destructive" : "success"} size="sm">
              {hiddenCount} hidden
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <TooltipProvider>
            {isLoading ? (
            <div className="py-10 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : totalReviews === 0 ? (
            <div className="py-12 text-center">
              <div className="inline-flex items-center justify-center rounded-full bg-muted/30 p-4 mb-5">
                <Clock className="h-12 w-12 text-muted-foreground/30" aria-hidden />
              </div>
              <h3 className="text-lg font-semibold">No reviews yet</h3>
              <p className="mt-2 text-sm text-muted-foreground max-w-xs mx-auto">
                No customer reviews have been submitted for your turfs yet.
              </p>
            </div>
          ) : (
            <>
              {/* Stats Overview */}
              <div className="flex flex-wrap gap-3 mb-6">
                <div className="flex-1 min-w-[150px] rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Total Reviews
                      </p>
                      <span className="text-lg font-bold text-foreground">{totalReviews}</span>
                    </div>
                    <div className="p-1.5 rounded-lg bg-primary/50 text-primary">
                      <User className="h-4 w-4 fill-current" aria-hidden />
                    </div>
                  </div>
                </div>
                <div className="flex-1 min-w-[150px] rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Average Rating
                      </p>
                      <div className="flex items-end gap-1 mt-0.5">
                        <span className="text-lg font-bold text-foreground">{avgRating.toFixed(1)}</span>
                        <span className="text-xs font-medium text-muted-foreground">/ 5</span>
                      </div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-yellow-50/50 text-yellow-400">
                      <Star className="h-4 w-4 fill-current" aria-hidden />
                    </div>
                  </div>
                </div>
                <div className="flex-1 min-w-[150px] rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Hidden
                      </p>
                      <span className="text-lg font-bold text-destructive">{hiddenCount}</span>
                    </div>
                    <div className="p-1.5 rounded-lg bg-destructive/50 text-destructive">
                      <EyeOff className="h-4 w-4 fill-current" aria-hidden />
                    </div>
                  </div>
                </div>
                <div className="flex-1 min-w-[150px] rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        With Replies
                      </p>
                      <span className="text-lg font-bold text-foreground">
                        {reviews.filter((r) => r.replies && r.replies.length > 0).length}
                      </span>
                    </div>
                    <div className="p-1.5 rounded-lg bg-muted/50 text-muted-foreground">
                      <MessageSquare className="h-4 w-4" aria-hidden />
                    </div>
                  </div>
                </div>
              </div>

              {/* Reviews Table */}
              <DataTable
                columns={[
                  {
                    key: "user",
                    header: "Customer",
                    render: (row) => (
                      <div className="flex items-center gap-3">
                        <div className="flex-shrink-0 rounded-full bg-muted p-1">
                          <User className="h-4 w-4 text-muted-foreground" aria-hidden />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{row.user.name}</p>
                          <p className="text-[10px] text-muted-foreground">{row.turf.name}</p>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: "rating",
                    header: "Rating",
                    render: (row) => (
                      <div className="flex items-center gap-1">
                        <RatingStars value={row.rating} size="h-3 w-3" />
                        <span className="font-medium text-foreground">{row.rating}/5</span>
                      </div>
                    ),
                  },
                  {
                    key: "comment",
                    header: "Review",
                    render: (row) => (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <p
                            className="max-w-[220px] truncate text-sm text-foreground/90 leading-relaxed"
                          >
                            {row.comment || "No comment added"}
                          </p>
                        </TooltipTrigger>
                        <TooltipContent side="top">
                          {row.comment || "No comment added"}
                        </TooltipContent>
                      </Tooltip>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    cellClassName: "text-right",
                    render: (row) => (
                      <Badge
                        variant={row.isHidden ? "destructive" : "success"}
                        size="sm"
                        className="whitespace-nowrap"
                      >
                        {row.isHidden ? "Hidden" : "Visible"}
                      </Badge>
                    ),
                  },
                  {
                    key: "actions",
                    header: "Actions",
                    sortable: false,
                    cellClassName: "text-right",
                    render: (row) => {
                      const isPendingAction =
                        isPending && pendingId === row.id;
                      const isReplying = openReplyId === row.id;

                      return (
                        <div className="flex w-full items-center justify-end gap-2">
                          {row.isHidden ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => unhideMutation.mutate(row.id)}
                              disabled={isPendingAction}
                              className="whitespace-nowrap text-success hover:bg-success/5"
                            >
                              <Eye className="h-3.5 w-3.5" /> Unhide
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => hideMutation.mutate(row.id)}
                              disabled={isPendingAction}
                              className="whitespace-nowrap text-destructive hover:bg-destructive/5"
                            >
                              <EyeOff className="h-3.5 w-3.5" /> Hide
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setOpenReplyId(isReplying ? null : row.id)}
                            disabled={isPendingAction}
                            className="whitespace-nowrap"
                          >
                            {isReplying ? "Cancel" : "Reply"}
                          </Button>
                        </div>
                      );
                    },
                  },
                ]}
                data={reviews}
                minWidth={950}
                emptyTitle="No reviews yet"
                emptyDescription="No customer reviews have been submitted for your turfs yet."
              />

              {/* Reply Forms */}
              {reviews.map((review) => (
                <div key={review.id} className="mt-4">
                  {openReplyId === review.id && (
                    <Card className="surface-elevated border border-primary/20">
                      <CardHeader>
                        <CardTitle className="text-sm font-semibold">Reply to {review.user.name}</CardTitle>
                      </CardHeader>
                      <CardContent className="py-4">
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleReply(review.id);
                          }}
                          className="space-y-3"
                        >
                          <div>
                            <Label htmlFor={`reply-${review.id}`} className="block text-xs font-medium mb-1">
                              Your reply
                            </Label>
                            <Textarea
                              id={`reply-${review.id}`}
                              placeholder="Write your response to this customer..."
                              value={replyTexts[review.id] || ""}
                              onChange={(e) =>
                                setReplyTexts((prev) => ({ ...prev, [review.id]: e.target.value }))
                              }
                              className="min-h-[80px]"
                            />
                          </div>
                          <div className="flex justify-end gap-2 pt-2 border-t border-border/50">
                            <Button type="button" variant="outline" size="sm" onClick={() => setOpenReplyId(null)}>
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              size="sm"
                              disabled={replyMutation.isPending && replyMutation.variables?.reviewId === review.id}
                            >
                              {replyMutation.isPending && replyMutation.variables?.reviewId === review.id ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />
                                  Sending...
                                </>
                              ) : (
                                "Send Reply"
                              )}
                            </Button>
                          </div>
                        </form>
                      </CardContent>
                    </Card>
                  )}
                  {review.replies && review.replies.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" aria-hidden />
                        Owner responses
                      </p>
                      {review.replies.map((reply) => (
                        <div
                          key={reply.id}
                          className="rounded-lg border border-border/50 bg-muted/40 p-3"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <div className="rounded-full bg-primary/10 p-1">
                              <User className="h-3 w-3 text-primary" aria-hidden />
                            </div>
                            <p className="text-xs font-medium text-foreground">{reply.user.name}</p>
                          </div>
                          <p className="text-sm text-foreground/90 leading-relaxed">{reply.comment}</p>
                          <p className="text-[10px] text-muted-foreground mt-2">
                            {formatDate(reply.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
          </TooltipProvider>
        </CardContent>
      </Card>
    </section>
  );
}
