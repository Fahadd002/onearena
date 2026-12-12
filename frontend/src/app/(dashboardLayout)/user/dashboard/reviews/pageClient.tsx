"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PaginationMeta } from "@/types/api.type";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { useAuth } from '@/context/AuthContext';
import { toast } from "sonner";
import { Star, MessageSquare, Loader2, ArrowLeft, X, BookOpen, Clock } from "lucide-react";
import { DataTable } from "@/components/premium/DataTable";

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
  turf: { id: string; name: string };
  replies: ReviewReply[];
};

type EligibilityResponse = {
  eligible: boolean;
  reason?: string;
  existingReview?: Review;
  turfId?: string;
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

export default function UserReviewsPage() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();

  const writeBookingId = searchParams.get("write");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: reviews = [], isLoading: reviewsLoading } = useQuery<Review[]>({
    queryKey: ["user-reviews"],
    queryFn: async () => {
      const result = await httpClient.get<{ data: Review[]; meta: PaginationMeta }>(`${API_ENDPOINTS.marketplace.reviews}?scope=user`);
      return result.data?.data ?? [];
    },
    enabled: !!session && !writeBookingId,
  });

  const totalReviews = reviews.length;
  const avgRating = totalReviews > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews : 0;

  const { data: eligibility, isLoading: eligibilityLoading } = useQuery<EligibilityResponse>({
    queryKey: ["review-eligibility", writeBookingId],
    queryFn: async () => {
      const result = await httpClient.get<EligibilityResponse>(
        API_ENDPOINTS.marketplace.reviewEligibility.replace(":bookingId", writeBookingId!)
      );
      return result.data ?? { eligible: false, reason: "Unknown error" };
    },
    enabled: !!session && !!writeBookingId,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writeBookingId) return;
    if (rating === 0) {
      toast.error("Please select a rating");
      return;
    }
    setIsSubmitting(true);
    try {
      await httpClient.post(
        API_ENDPOINTS.marketplace.reviewCreate.replace(":bookingId", writeBookingId),
        { rating, comment: comment.trim() }
      );
      toast.success("Review submitted successfully");
      router.push("/user/dashboard/reviews");
      queryClient.invalidateQueries({ queryKey: ["user-reviews"] });
    } catch (error) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Failed to submit review";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    router.push("/user/dashboard/reviews");
  };

  if (writeBookingId) {
    if (eligibilityLoading) {
      return (
        <section className="dashboard-section space-y-6">
          <Card className="surface-elevated">
            <CardHeader>
              <CardTitle className="text-xl font-bold">Write Review</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            </CardContent>
          </Card>
        </section>
      );
    }

    if (!eligibility?.eligible) {
      return (
        <section className="dashboard-section space-y-6">
          <Card className="surface-elevated">
            <CardHeader>
              <CardTitle className="text-xl font-bold">Write Review</CardTitle>
            </CardHeader>
            <CardContent className="text-center py-8">
              <X className="mx-auto h-10 w-10 text-destructive/50" />
              <p className="mt-3 text-sm text-muted-foreground">
                {eligibility?.reason || "This booking is not eligible for review."}
              </p>
              {eligibility?.existingReview && (
                <p className="mt-2 text-sm text-muted-foreground">
                  You have already reviewed this booking.
                </p>
              )}
              <Button variant="outline" onClick={handleCancel} className="mt-6">
                <ArrowLeft className="h-4 w-4 mr-1" /> Back to reviews
              </Button>
            </CardContent>
          </Card>
        </section>
      );
    }

    return (
      <section className="dashboard-section space-y-6">
        <Card className="surface-elevated">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle className="text-xl font-bold">Write Review</CardTitle>
            <Button variant="outline" size="sm" onClick={handleCancel}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <Label className="block text-sm font-medium mb-2">Your rating</Label>
                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Select rating">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      role="radio"
                      aria-checked={rating === i + 1}
                      onClick={() => setRating(i + 1)}
                      className={`p-1.5 transition-all duration-200 ${
                        i < rating ? "text-yellow-400" : "text-border hover:text-yellow-300"
                      }`}
                      aria-label={`${i + 1} star${i + 1 > 1 ? "s" : ""}`}
                    >
                      <Star className={`h-7 w-7 ${i < rating ? "fill-current" : ""}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label htmlFor="comment" className="block text-sm font-medium mb-2">
                  Tell us about your experience
                </Label>
                <Textarea
                  id="comment"
                  placeholder="What did you enjoy about this turf?..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="min-h-[140px]"
                  maxLength={1000}
                />
                <p className="mt-1.5 text-xs text-muted-foreground">{comment.length}/1000 characters</p>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting || rating === 0}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Submitting...
                    </>
                  ) : (
                    "Post Review"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="dashboard-section space-y-6">
      <Card className="surface-elevated">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <BookOpen className="h-5 w-5 text-primary" aria-hidden />
            </div>
            <CardTitle className="text-xl font-bold">Your Reviews</CardTitle>
          </div>
          <Button
            onClick={() => router.push("/turfs")}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <BookOpen className="h-4 w-4" aria-hidden /> Browse Turfs
          </Button>
        </CardHeader>
        <CardContent>
          {reviewsLoading ? (
            <div className="space-y-3 py-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          ) : totalReviews === 0 ? (
            <div className="py-10 text-center">
              <div className="rounded-full bg-muted/30 p-4 mx-auto mb-4">
                <Clock className="h-10 w-10 text-muted-foreground/30" aria-hidden />
              </div>
              <h3 className="text-lg font-semibold">No reviews yet</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                You haven't shared any feedback yet. After your next booking, you can write a review to help
                other players discover great turfs.
              </p>
              <Button
                onClick={() => router.push("/turfs")}
                variant="default"
                className="mt-4"
              >
                <BookOpen className="h-4 w-4 mr-2" aria-hidden /> Explore Turfs
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-3 text-sm">
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" aria-hidden />
                    <span className="font-medium text-foreground">{avgRating.toFixed(1)} / 5</span>
                  </div>
                  <span className="text-muted-foreground">·</span>
                  <span className="font-medium text-foreground">{totalReviews} review{totalReviews !== 1 ? "s" : ""}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {reviews.filter((r) => r.replies && r.replies.length > 0).length} owner response{reviews.filter((r) => r.replies && r.replies.length > 0).length !== 1 ? "s" : ""}
                </div>
              </div>
              <DataTable
                columns={[
                  {
                    key: "turf",
                    header: "Turf",
                    render: (row) => (
                      <div className="flex items-center gap-3">
                        <div className="flex-shrink-0 rounded-lg bg-muted p-2">
                          <BookOpen className="h-4 w-4 text-muted-foreground/50" aria-hidden />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{row.turf.name}</p>
                          {row.replies && row.replies.length > 0 && (
                            <p className="text-[10px] text-primary font-medium flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" aria-hidden />
                              Owner responded
                            </p>
                          )}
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
                      <p className="max-w-[260px] truncate text-sm text-foreground/90 leading-relaxed" title={row.comment || "No comment added"}>
                        {row.comment || "No comment added"}
                      </p>
                    ),
                  },
                  {
                    key: "date",
                    header: "Date",
                    cellClassName: "text-right",
                    render: (row) => (
                      <p className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                        {formatDate(row.createdAt)}
                      </p>
                    ),
                  },
                ]}
                data={reviews}
                minWidth={900}
                emptyTitle="No reviews yet"
                emptyDescription="Your review history will appear here."
              />
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
