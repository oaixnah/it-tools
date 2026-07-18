import { screen } from "@testing-library/react";

interface SelectUser {
  click(element: Element): Promise<void>;
  keyboard(text: string): Promise<void>;
}

export async function chooseSelectOption(
  user: SelectUser,
  label: string,
  optionName: string,
) {
  const trigger = screen.getByLabelText(label);
  await user.click(trigger);
  await user.click(await screen.findByRole("option", { name: optionName }));
  return trigger;
}

export async function readSelectOptions(user: SelectUser, label: string) {
  await user.click(screen.getByLabelText(label));
  const options = screen
    .getAllByRole("option")
    .map((option) => option.textContent?.trim());
  await user.keyboard("{Escape}");
  return options;
}
