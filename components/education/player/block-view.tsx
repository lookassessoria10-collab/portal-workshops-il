"use client";

import type { PublicEvaluation } from "@/app/actions/education-player";
import type { ClientBlock } from "@/lib/education/engine/blocks";
import {
  AnimationView,
  BranchingDecisionView,
  ComparisonSliderView,
  HotspotImageView,
  ImageView,
  LayeredImageView,
  MatchingView,
  MultipleChoiceView,
  MultipleResponseView,
  OrderingView,
  ProgressiveRevealView,
  ReferencesView,
  RichTextView,
  SummaryView,
  TimelineView,
  VisualIdentificationView,
  type MediaUrls
} from "./block-views";

/* eslint-disable @typescript-eslint/no-explicit-any */
const expository: Record<string, (args: { props: any; media: MediaUrls }) => React.ReactNode> = {
  richText: ({ props }) => <RichTextView props={props} />,
  image: ({ props, media }) => <ImageView props={props} media={media} />,
  progressiveReveal: ({ props }) => <ProgressiveRevealView props={props} />,
  comparisonSlider: ({ props, media }) => <ComparisonSliderView props={props} media={media} />,
  hotspotImage: ({ props, media }) => <HotspotImageView props={props} media={media} />,
  timeline: ({ props, media }) => <TimelineView props={props} media={media} />,
  references: ({ props }) => <ReferencesView props={props} />,
  summary: ({ props }) => <SummaryView props={props} />,
  layeredImage: ({ props, media }) => <LayeredImageView props={props} media={media} />,
  animation: ({ props, media }) => <AnimationView props={props} media={media} />
};
const interactive: Record<string, (args: any) => React.ReactNode> = {
  multipleChoice: (args) => <MultipleChoiceView {...args} />,
  multipleResponse: (args) => <MultipleResponseView {...args} />,
  ordering: (args) => <OrderingView {...args} />,
  matching: (args) => <MatchingView {...args} />,
  branchingDecision: (args) => <BranchingDecisionView {...args} />,
  visualIdentification: (args) => <VisualIdentificationView {...args} />
};
/* eslint-enable @typescript-eslint/no-explicit-any */

export function BlockView({ block, media, evaluation, disabled, onSubmit, feedback }: { block: ClientBlock; media: MediaUrls; evaluation: PublicEvaluation | null; disabled: boolean; onSubmit: (response: unknown) => void; feedback?: React.ReactNode }) {
  const ask = interactive[block.blockType];
  const show = expository[block.blockType];
  return (
    <div className="edu-block">
      {ask ? ask({ props: block.props, media, evaluation, disabled, onSubmit, feedback }) : show ? show({ props: block.props, media }) : <p>Bloco não suportado nesta versão do aplicativo.</p>}
    </div>
  );
}
