import * as React from "react";
import { ThemeColor, getThemeColorCssValue } from "@yext/visual-editor";

const resolveCssVarColor = (
  element: Element,
  varName: string
): string | undefined => {
  return window.getComputedStyle(element).getPropertyValue(varName).trim();
};

const resolveContrastColor = (
  element: Element,
  textToken: string
): string | undefined => {
  if (textToken === "black") {
    return "#000000";
  }

  if (textToken === "white") {
    return "#FFFFFF";
  }

  if (textToken) {
    return resolveCssVarColor(element, `--colors-${textToken}`);
  }

  return undefined;
};

// Renders a Mapbox-style pin with theme-aware fill and contrast-aware icon/number in the center.
export const MapPinIcon = ({
  color,
  resultIndex,
  icon,
  iconWidth,
  disableContrastIcon,
  aspectRatio,
  selected,
  imageAsPin,
  imageSizeMultiplier,
}: {
  color?: ThemeColor;
  resultIndex?: number;
  icon?: string;
  iconWidth: number;
  disableContrastIcon?: boolean;
  aspectRatio?: number;
  selected?: boolean;
  /** Renders `icon` as the whole pin (no teardrop background), at the standard pin size. */
  imageAsPin?: boolean;
  /** Scales an `imageAsPin` image around the pin tip. 1 is the default pin size. */
  imageSizeMultiplier?: number;
}) => {
  const pinHeight = 41;
  const pinWidth = 27;
  const pinScale = 1.5;

  const centerX = 13.5;
  const centerY = 13.5;
  const iconHeight = aspectRatio ? iconWidth / aspectRatio : iconWidth;

  const backgroundToken = color?.selectedColor;
  const textToken = color?.contrastingColor;
  const svgRef = React.useRef<SVGSVGElement>(null);
  const [contrastColor, setContrastColor] = React.useState<string | undefined>(
    undefined
  );

  React.useLayoutEffect(() => {
    // Resolve icon/text contrast color using the theme's text token
    if (svgRef.current && textToken) {
      setContrastColor(resolveContrastColor(svgRef.current, textToken));
    }
  }, [textToken]);

  // SVG children use currentColor for the pin fill; apply contrast for text/icon.
  const svgStyle = React.useMemo<React.CSSProperties | undefined>(
    () =>
      backgroundToken
        ? { color: getThemeColorCssValue(backgroundToken) }
        : undefined,
    [backgroundToken]
  );

  // Pins showing an icon or image can't show the number in the center, so show it in a badge that is always white with black text, whatever the pin color.
  const numberBadge = !!resultIndex && (
    <g aria-hidden="true">
      <circle
        cx="23"
        cy="4"
        r="7.5"
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth="1"
      />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontWeight="bold"
        fontSize={resultIndex > 99 ? 7 : 9}
        x="23"
        y="4.5"
        fill="#000000"
      >
        {resultIndex}
      </text>
    </g>
  );

  if (imageAsPin && icon) {
    // The image is anchored at the pin tip and scaled around it, so the layout box (and
    // therefore the map offset) is the same as other pins for every size and in the selected state.
    const scale =
      imageSizeMultiplier && imageSizeMultiplier > 0 ? imageSizeMultiplier : 1;
    const tipX = 13.5;
    const tipY = 35;
    return (
      <div className="components block cursor-pointer">
        <svg
          ref={svgRef}
          style={svgStyle}
          display="block"
          overflow="visible"
          height={selected ? pinScale * pinHeight : pinHeight}
          width={selected ? pinScale * pinWidth : pinWidth}
          viewBox="0 0 27 41"
          aria-hidden="true"
          focusable="false"
        >
          <g
            transform={`translate(${tipX} ${tipY}) scale(${scale}) translate(${-tipX} ${-tipY})`}
          >
            <image
              href={icon}
              x="0"
              y={tipY - pinHeight}
              width={pinWidth}
              height={pinHeight}
              preserveAspectRatio="xMidYMax meet"
            />
          </g>
          {numberBadge}
        </svg>
      </div>
    );
  }

  return (
    <div className="components block cursor-pointer">
      <svg
        ref={svgRef}
        style={svgStyle}
        display="block"
        height={selected ? pinScale * pinHeight : pinHeight}
        width={selected ? pinScale * pinWidth : pinWidth}
        viewBox="0 0 27 41"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <radialGradient id="shadowGradient">
            <stop offset="10%" stopOpacity="0.4"></stop>
            <stop offset="100%" stopOpacity="0.05"></stop>
          </radialGradient>
        </defs>
        <ellipse
          cx="13.5"
          cy="34.8"
          rx="10.5"
          ry="5.25"
          fill="url(#shadowGradient)"
        ></ellipse>
        <path
          fill="currentColor"
          d="M27,13.5C27,19.07 20.25,27 14.75,34.5C14.02,35.5 12.98,35.5 12.25,34.5C6.75,27 0,19.22 0,13.5C0,6.04 6.04,0 13.5,0C20.96,0 27,6.04 27,13.5Z"
        ></path>
        <path
          opacity="0.25"
          d="M13.5,0C6.04,0 0,6.04 0,13.5C0,19.22 6.75,27 12.25,34.5C13,35.52 14.02,35.5 14.75,34.5C20.25,27 27,19.07 27,13.5C27,6.04 20.96,0 13.5,0ZM13.5,1C20.42,1 26,6.58 26,13.5C26,15.9 24.5,19.18 22.22,22.74C19.95,26.3 16.71,30.14 13.94,33.91C13.74,34.18 13.61,34.32 13.5,34.44C13.39,34.32 13.26,34.18 13.06,33.91C10.28,30.13 7.41,26.31 5.02,22.77C2.62,19.23 1,15.95 1,13.5C1,6.58 6.58,1 13.5,1Z"
        ></path>
        {icon ? (
          <image
            href={icon}
            x={centerX - iconWidth / 2}
            y={centerY - iconHeight / 2}
            width={iconWidth}
            height={iconHeight}
            filter={
              contrastColor === "#000000" || disableContrastIcon
                ? "invert(0)"
                : "invert(1)"
            }
            preserveAspectRatio="xMidYMid slice"
          />
        ) : (
          !!resultIndex && (
            <text
              textAnchor="middle"
              fontWeight="bold"
              fontSize={iconWidth}
              x="50%"
              y="50%"
              fill={contrastColor ?? "white"}
            >
              {resultIndex}
            </text>
          )
        )}
        {icon && numberBadge}
      </svg>
    </div>
  );
};
