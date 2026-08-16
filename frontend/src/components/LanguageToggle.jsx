import { Menu, ActionIcon } from "@mantine/core";
import { useDirection } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { IconLanguage, IconCheck } from "@tabler/icons-react";
import { isRtlLang } from "../i18n/index.js";

const LANGS = [
  { code: "en", label: "English" },
  { code: "ur", label: "اردو" },
];

export default function LanguageToggle() {
  const { i18n } = useTranslation();
  const { setDirection } = useDirection();
  const current = i18n.language?.startsWith("ur") ? "ur" : "en";

  function change(code) {
    i18n.changeLanguage(code);
    localStorage.setItem("pms_lang", code);
    const dir = isRtlLang(code) ? "rtl" : "ltr";
    setDirection(dir);
    document.documentElement.dir = dir;
    document.documentElement.lang = code;
  }

  return (
    <Menu shadow="md" width={160} position="bottom-end">
      <Menu.Target>
        <ActionIcon variant="default" size="lg" radius="md" aria-label="Change language">
          <IconLanguage size={18} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {LANGS.map((l) => (
          <Menu.Item
            key={l.code}
            onClick={() => change(l.code)}
            rightSection={current === l.code ? <IconCheck size={14} /> : null}
          >
            {l.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
