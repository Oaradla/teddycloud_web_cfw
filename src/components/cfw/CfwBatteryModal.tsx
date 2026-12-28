import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Descriptions, Modal, Popconfirm, Space, Typography } from "antd";

import { cfwApi, CfwBatteryTest, formatTime } from "../../api/cfwApi";
import { useTeddyCloud } from "../../provider/TeddyCloudProvider";
import { NotificationTypeEnum } from "../../types/teddyCloudNotificationTypes";
import { batteryWarning, durationText } from "./cfwBattery";
import { cfwMessage } from "./cfwMessages";

const { Paragraph, Text } = Typography;

const POLL_MS = 5000;

interface CfwBatteryModalProps {
    boxId: string;
    boxName: string;
    onClose: () => void;
}

/** what the server learned about the battery of a box, and the test that measures it: from full until
 *  the box switches itself off */
export const CfwBatteryModal: React.FC<CfwBatteryModalProps> = ({ boxId, boxName, onClose }) => {
    const { t } = useTranslation();
    const { addNotification } = useTeddyCloud();
    const [test, setTest] = useState<CfwBatteryTest | undefined>();
    const [busy, setBusy] = useState(false);

    const refresh = useCallback(
        () =>
            cfwApi.batteryTest(boxId).then(setTest, () => {
                // the next poll tries again
            }),
        [boxId],
    );
    useEffect(() => {
        refresh();
        const timer = window.setInterval(refresh, POLL_MS);
        return () => window.clearInterval(timer);
    }, [refresh]);

    const act = async (action: "start" | "cancel" | "newBattery") => {
        setBusy(true);
        const result = await cfwApi.batteryTestAction(boxId, action);
        if (!result.ok) {
            addNotification(
                NotificationTypeEnum.Error,
                t("cfw.battery.failed"),
                cfwMessage(t, result.message),
                boxName,
            );
        }
        await refresh();
        setBusy(false);
    };

    const active = test?.state === "waiting" || test?.state === "running";
    const warning = test && batteryWarning(test);
    const minutes = (sec: number) => durationText(Math.floor(sec / 60));

    return (
        <Modal
            open
            title={t("cfw.battery.title", { name: boxName })}
            onCancel={onClose}
            footer={<Button onClick={onClose}>{t("cfw.battery.close")}</Button>}
        >
            {test ? (
                <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
                    {warning ? (
                        <Alert
                            type="warning"
                            showIcon
                            title={t(`cfw.battery.${warning.kind}`, { percent: warning.percent })}
                        />
                    ) : null}
                    <Descriptions size="small" column={1} bordered>
                        <Descriptions.Item label={t("cfw.battery.capacity")}>
                            {test.capacityMin
                                ? durationText(test.capacityMin)
                                : t("cfw.battery.notMeasured")}
                        </Descriptions.Item>
                        {test.charge !== undefined ? (
                            <Descriptions.Item label={t("cfw.battery.charge")}>
                                {test.charge} %
                            </Descriptions.Item>
                        ) : null}
                        {test.since ? (
                            <Descriptions.Item label={t("cfw.battery.since")}>
                                {formatTime(test.since)}
                            </Descriptions.Item>
                        ) : null}
                        {test.runs.length ? (
                            <Descriptions.Item label={t("cfw.battery.runs")}>
                                {[...test.runs].reverse().map((run) => (
                                    <div key={run.time}>
                                        {minutes(run.sec)}{" "}
                                        <Text type="secondary">({formatTime(run.time)})</Text>
                                    </div>
                                ))}
                            </Descriptions.Item>
                        ) : null}
                        {test.charges?.length ? (
                            <Descriptions.Item label={t("cfw.battery.charges")}>
                                {[...test.charges].reverse().map((charge) => (
                                    <div key={charge.time}>
                                        {minutes(charge.sec)} · {(charge.mWh / 1000).toFixed(1)} Wh{" "}
                                        <Text type="secondary">({formatTime(charge.time)})</Text>
                                    </div>
                                ))}
                            </Descriptions.Item>
                        ) : null}
                    </Descriptions>

                    {test.state === "waiting" ? (
                        <Alert type="info" showIcon title={t("cfw.battery.waiting")} />
                    ) : null}
                    {test.state === "running" ? (
                        <Alert
                            type={test.playing ? "info" : "warning"}
                            showIcon
                            title={t("cfw.battery.running", { time: minutes(test.sec) })}
                            description={t(
                                test.playing ? "cfw.battery.runningHint" : "cfw.battery.notPlaying",
                            )}
                        />
                    ) : null}
                    {test.state === "done" ? (
                        <Alert
                            type="success"
                            showIcon
                            title={t("cfw.battery.done", { time: minutes(test.sec) })}
                        />
                    ) : null}
                    {test.state === "charged" || test.state === "notFull" ? (
                        <Alert type="warning" showIcon title={t(`cfw.battery.${test.state}`)} />
                    ) : null}

                    {active ? (
                        <Button danger loading={busy} onClick={() => act("cancel")}>
                            {t("cfw.battery.cancel")}
                        </Button>
                    ) : (
                        <div>
                            <Paragraph type="secondary">{t("cfw.battery.intro")}</Paragraph>
                            <Button
                                type="primary"
                                loading={busy}
                                disabled={!test.station && !test.full}
                                onClick={() => act("start")}
                            >
                                {t("cfw.battery.start")}
                            </Button>
                            {!test.station && !test.full ? (
                                <div>
                                    <Text type="secondary">{t("cfw.battery.chargeFirst")}</Text>
                                </div>
                            ) : null}
                        </div>
                    )}

                    <Popconfirm
                        title={t("cfw.battery.newBattery")}
                        description={t("cfw.battery.newBatteryHint")}
                        styles={{ root: { maxWidth: 360 } }}
                        okText={t("cfw.battery.newBatteryOk")}
                        cancelText={t("cfw.battery.close")}
                        onConfirm={() => act("newBattery")}
                    >
                        <Button disabled={busy}>{t("cfw.battery.newBattery")}</Button>
                    </Popconfirm>
                </Space>
            ) : null}
        </Modal>
    );
};
