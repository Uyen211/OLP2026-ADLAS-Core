// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useEffect, useRef } from "react";
import rough from "roughjs";

export type RoughDoodleVariant = "sun" | "star" | "compass" | "sparkle";

export interface RoughDoodleProps {
  variant?: RoughDoodleVariant;
  size?: number;
  className?: string;
}

/**
 * Hand-drawn sketchy SVG doodle rendered via roughjs (MIT) in the
 * Crisp Sky & Solar Academy palette (#0F2236 ink, #FFC22F, #F58B05, #C4E9F2).
 */
export const RoughDoodle: React.FC<RoughDoodleProps> = ({
  variant = "sun",
  size = 44,
  className = "",
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }

    const rc = rough.svg(svg);
    const seed = 42;

    if (variant === "sun") {
      svg.appendChild(
        rc.circle(24, 24, 20, {
          stroke: "#0F2236",
          strokeWidth: 1.6,
          fill: "#FFC22F",
          fillStyle: "hachure",
          hachureAngle: -41,
          hachureGap: 3.5,
          roughness: 1.4,
          seed,
        })
      );
      const rays: [number, number, number, number][] = [
        [24, 4, 24, 10],
        [24, 38, 24, 44],
        [4, 24, 10, 24],
        [38, 24, 44, 24],
        [10, 10, 14, 14],
        [34, 34, 38, 38],
        [38, 10, 34, 14],
        [14, 34, 10, 38],
      ];
      rays.forEach(([x1, y1, x2, y2], idx) => {
        svg.appendChild(
          rc.line(x1, y1, x2, y2, {
            stroke: "#F58B05",
            strokeWidth: 1.8,
            roughness: 1.2,
            seed: seed + idx + 1,
          })
        );
      });
    } else if (variant === "star") {
      svg.appendChild(
        rc.polygon(
          [
            [24, 4],
            [29, 17],
            [43, 18],
            [32, 27],
            [36, 41],
            [24, 33],
            [12, 41],
            [16, 27],
            [5, 18],
            [19, 17],
          ],
          {
            stroke: "#0F2236",
            strokeWidth: 1.5,
            fill: "#FFC22F",
            fillStyle: "hachure",
            hachureGap: 3.5,
            roughness: 1.3,
            seed,
          }
        )
      );
    } else if (variant === "compass") {
      svg.appendChild(
        rc.circle(24, 24, 34, {
          stroke: "#0F2236",
          strokeWidth: 1.5,
          fill: "#C4E9F2",
          fillStyle: "hachure",
          hachureGap: 4,
          roughness: 1.3,
          seed,
        })
      );
      svg.appendChild(
        rc.polygon(
          [
            [24, 11],
            [29, 24],
            [24, 37],
            [19, 24],
          ],
          {
            stroke: "#0F2236",
            strokeWidth: 1.4,
            fill: "#F58B05",
            fillStyle: "solid",
            roughness: 1.1,
            seed: seed + 1,
          }
        )
      );
    } else {
      // sparkle
      svg.appendChild(
        rc.polygon(
          [
            [24, 5],
            [28, 20],
            [43, 24],
            [28, 28],
            [24, 43],
            [20, 28],
            [5, 24],
            [20, 20],
          ],
          {
            stroke: "#0F2236",
            strokeWidth: 1.5,
            fill: "#FFC22F",
            fillStyle: "cross-hatch",
            hachureGap: 4,
            roughness: 1.4,
            seed,
          }
        )
      );
    }
  }, [variant]);

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    />
  );
};
