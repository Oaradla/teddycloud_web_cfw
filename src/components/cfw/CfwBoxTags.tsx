import React from "react";
import { useTranslation } from "react-i18next";
import { Tag, Tooltip } from "antd";
import {
    ExperimentOutlined,
    ThunderboltFilled,
    ThunderboltOutlined,
    WarningOutlined,
} from "@ant-design/icons";

import { CfwBox, CfwCard, cfwEnabledFor, formatBuild } from "../../api/cfwApi";
import { batteryColor, batteryLevel, batteryWarning, durationText } from "./cfwBattery";
import { cardUsedPercent, cardWarning, gigabytes } from "./cfwCard";

/** how full the SD card is, with a warning when its transfers keep failing */
const CardTag: React.FC<{ card: CfwCard }> = ({ card }) => {
    const { t, i18n } = useTranslation();
    const used = cardUsedPercent(card);
    const errors = card.readErrors + card.writeErrors;
    const warning = cardWarning(card);
    return (
        <Tooltip
            title={
                <>
                    {card.freeMb !== undefined
                        ? t("cfw.box.cardTooltip", {
                              free: gigabytes(card.freeMb, i18n.language),
                              total: gigabytes(card.totalMb, i18n.language),
                          })
                        : t("cfw.box.cardUnknown")}
                    {errors ? (
                        <div>
                            {t("cfw.box.cardErrors", {
                                read: card.readErrors,
                                write: card.writeErrors,
                                time: new Date(card.errorTime * 1000).toLocaleString(),
                            })}
                        </div>
                    ) : null}
                    {warning ? <div>{t("cfw.box.cardWarning")}</div> : null}
                </>
            }
        >
            <Tag color={warning ? "orange" : undefined} style={{ marginInlineEnd: 4 }}>
                {warning ? <WarningOutlined /> : null} SD
                {used !== undefined ? (
                    <>
                        <span
                            style={{
                                display: "inline-block",
                                width: 32,
                                height: 6,
                                margin: "0 6px",
                                borderRadius: 3,
                                verticalAlign: "middle",
                                background: `linear-gradient(to right, currentColor ${used}%, transparent ${used}%)`,
                                boxShadow: "0 0 0 1px currentColor",
                                opacity: 0.6,
                            }}
                        />
                        {used} %
                    </>
                ) : (
                    ` ${gigabytes(card.totalMb, i18n.language)}`
                )}
            </Tag>
        </Tooltip>
    );
};

/** a small battery filled in the colour of its level; on the charger with a level not known a flash in it, as
 *  an empty one would look discharged */
const BatterySymbol: React.FC<{
    percent?: number;
    station?: boolean;
    low?: boolean;
    critical?: boolean;
}> = ({ percent, station, low, critical }) => (
    <span
        aria-hidden
        data-testid="battery-symbol"
        style={{
            display: "inline-flex",
            alignItems: "center",
            verticalAlign: "middle",
            marginTop: -2,
        }}
    >
        <span
            style={{
                boxSizing: "border-box",
                width: 30,
                height: 13,
                padding: 1,
                border: "1px solid currentColor",
                borderRadius: 3,
                display: "flex",
                alignItems: "center",
                justifyContent: percent === undefined ? "center" : undefined,
            }}
        >
            {percent !== undefined ? (
                <span
                    style={{
                        display: "block",
                        /* a nearly empty battery still shows its red */
                        width: `${Math.min(100, Math.max(8, percent))}%`,
                        height: "100%",
                        borderRadius: 1,
                        background: batteryColor(percent, low, critical),
                    }}
                />
            ) : station ? (
                <ThunderboltFilled style={{ fontSize: 9 }} />
            ) : null}
        </span>
        <span
            style={{
                width: 2,
                height: 5,
                borderRadius: "0 1px 1px 0",
                background: "currentColor",
            }}
        />
    </span>
);

/** battery report and running build of a box with the custom firmware, for its box card; onBattery opens the
 *  battery test, when the server has it and the user may start it */
export const CfwBoxTags: React.FC<{ box?: CfwBox; onBattery?: () => void }> = ({
    box,
    onBattery,
}) => {
    const { t } = useTranslation();
    if (!box || !cfwEnabledFor(box)) return null;
    const remaining =
        box.battery && !box.battery.station && box.battery.remainingMin
            ? durationText(box.battery.remainingMin)
            : undefined;
    const level = box.battery && batteryLevel(box.battery);
    const charging = box.battery?.station ? box.battery.charging : undefined;
    const warning = box.battery && batteryWarning(box.battery);
    const testing = box.battery?.test === "waiting" || box.battery?.test === "running";
    const openBattery = box.battery?.test ? onBattery : undefined;

    /* lines of their own: next to the version and the MAC they do not fit a phone */
    return (
        <div style={{ display: "flex", flexWrap: "wrap", rowGap: 4, marginBottom: 4 }}>
            {box.battery && box.showBattery !== false ? (
                <Tooltip
                    title={
                        <>
                            {t(
                                box.battery.station
                                    ? "cfw.box.batteryTooltipStation"
                                    : "cfw.box.batteryTooltip",
                                {
                                    time: new Date(box.battery.time * 1000).toLocaleString(),
                                },
                            )}
                            {remaining ? (
                                <div>{t("cfw.box.batteryRemaining", { time: remaining })}</div>
                            ) : null}
                            {charging ? (
                                <div>
                                    {charging === "full"
                                        ? t("cfw.box.batteryFull")
                                        : box.battery.chargeLeftMin
                                          ? t("cfw.box.batteryChargeLeft", {
                                                time: durationText(box.battery.chargeLeftMin),
                                            })
                                          : t("cfw.box.batteryCharging")}
                                </div>
                            ) : null}
                            {warning ? (
                                <div>
                                    {t(`cfw.battery.${warning.kind}`, { percent: warning.percent })}
                                </div>
                            ) : null}
                            {openBattery ? <div>{t("cfw.battery.open")}</div> : null}
                        </>
                    }
                >
                    <Tag
                        color={
                            box.battery.critical
                                ? "red"
                                : box.battery.low
                                  ? "orange"
                                  : box.battery.station
                                    ? "green"
                                    : undefined
                        }
                        style={{
                            marginInlineEnd: 4,
                            cursor: openBattery ? "pointer" : undefined,
                        }}
                        onClick={openBattery}
                    >
                        <BatterySymbol
                            percent={level}
                            station={box.battery.station}
                            /* on the charger they are left over from before */
                            low={!box.battery.station && box.battery.low}
                            critical={!box.battery.station && box.battery.critical}
                        />{" "}
                        {testing ? <ExperimentOutlined /> : null}
                        {warning ? <WarningOutlined /> : null}
                        {box.battery.station && level !== undefined ? (
                            <ThunderboltOutlined />
                        ) : null}{" "}
                        {/* on the charger the box measures the charger, not the battery */}
                        {!box.battery.station && box.battery.percent !== undefined
                            ? `${box.battery.percent} % · `
                            : ""}
                        {charging === "full" ? (
                            "100 %"
                        ) : charging && box.battery.chargeLeftMin ? (
                            `${box.battery.chargePercent} % · ~${durationText(box.battery.chargeLeftMin)}`
                        ) : (
                            <>
                                {(box.battery.mv / 1000).toFixed(2)} V
                                {remaining ? ` · ~${remaining}` : ""}
                            </>
                        )}
                    </Tag>
                </Tooltip>
            ) : null}
            {box.card ? <CardTag card={box.card} /> : null}
            {box.isCfw ? (
                <Tooltip title={t("cfw.box.badgeTooltip", { build: formatBuild(box.version) })}>
                    <Tag
                        color={box.rolledBackBuild ? "orange" : "geekblue"}
                        style={{ marginInlineEnd: 4 }}
                    >
                        CFW {formatBuild(box.version).slice(0, 10)}
                    </Tag>
                </Tooltip>
            ) : null}
        </div>
    );
};
