import { test, expect } from '@playwright/test';

test.use({
  locale: 'en-US'
});

test('test', async ({ page }) => {
  // 打开 Teams / Open Teams.
  await page.goto('https://gov.teams.microsoft.us/v2');
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).click();
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).fill('TarunAdmin@teamseugcch3.onmicrosoft.us');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: 'Enter the password for' }).click();
  await page.getByRole('textbox', { name: 'Enter the password for' }).fill('');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('checkbox', { name: 'Don\'t show this again' }).check();
  await page.getByRole('button', { name: 'Yes' }).click();
  await page.goto('https://gov.teams.microsoft.us/v2');
  // Teams 已打开 / Teams is opened.

  // 打开日历 / Open Calendar.
  await page.getByRole('button', { name: 'Calendar (Ctrl+Shift+3)' }).click();
  // 打开日历更多选项 / Open calendar options.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('toolbar', { name: 'Calendar toolbar' }).getByRole('button', { name: 'More options' }).click();
  // 打开日历设置 / Open calendar settings.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByText('Calendar settings').click();
  // 查看工作时间和地点 / View work hours and location.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('tab', { name: 'Work hours and location' }).click();
  // 关闭设置 / Close settings.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Close settings' }).click();
  // 打开个人资料菜单 / Open the profile menu.
  await page.getByRole('button', { name: 'Your profile, status Available' }).click();
  // 展开工作地点选项 / Expand work location options.
  await page.locator('#menur76 > .fui-MenuItem__submenuIndicator > .fui-Icon-filled').click();
  // 将工作地点设为办公室 / Set work location to Office.
  await page.locator('span').filter({ hasText: 'Office' }).first().click();
  // 再次展开工作地点选项 / Reopen work location options.
  await page.locator('#menur76 > .fui-MenuItem__submenuIndicator > .fui-Icon-filled').click();
  // 清除工作地点 / Clear work location.
  await page.getByText('Clear work location').click();
  // 打开 Planner / Open Planner.
  await page.locator('[id="com.microsoft.teamspace.tab.planner"]').click();
  // 查看我的计划 / View My plans.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('left-nav-option-myplans').click();
  // 打开计划 / Open a plan.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('open-button').click();
  // 打开 Test Task 任务 / Open Test Task.
  await page.locator('iframe[title="Planner"]').contentFrame().getByRole('listitem', { name: 'Test Task' }).getByTestId('task-card-content').click();
  // 切换到评论选项卡 / Switch to Comments.
  await page.locator('iframe[title="Planner"]').contentFrame().getByRole('tab', { name: 'Comments' }).click();
  // 聚焦新评论输入框 / Focus the new comment box.
  await page.locator('iframe[title="Planner"]').contentFrame().getByRole('textbox', { name: 'New comment' }).click();
  // 输入任务评论 / Enter a task comment.
  await page.locator('iframe[title="Planner"]').contentFrame().getByRole('textbox', { name: 'New comment' }).fill('1111');
  // 发送任务评论 / Send the task comment.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('send-comment-button').click();
  // 关闭任务详情 / Close task details.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('task-editor-dismiss-button').click();
  // 打开更多应用 / View more apps.
  await page.getByRole('button', { name: 'View more apps' }).click();
  // 搜索 OneDrive / Search for OneDrive.
  await page.getByRole('searchbox', { name: 'Search for apps' }).fill('onedrive');
  // 打开 OneDrive / Open OneDrive.
  await page.getByRole('button', { name: 'OneDrive' }).click();
  // 查看我的文件 / View My files.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'My files' }).click();
  // 查看主页 / View Home.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Home' }).click();
  // 查看库 / View Libraries.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Libraries' }).click();
  // 查看收藏夹 / View Favorites.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Favorites' }).click();
  // 查看共享文件 / View Shared files.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Shared' }).click();
  // 打开文件操作菜单 / Open the file actions menu.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Show more actions for this' }).click();
  // 提前监听下载事件 / Start listening for the download.
  const downloadPromise = page.waitForEvent('download');
  // 下载文件 / Download the file.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('menuitem', { name: 'Download' }).click();
  // 等待下载事件触发 / Wait for the download event.
  const download = await downloadPromise;
  // 打开聊天 / Open Chat.
  await page.getByRole('button', { name: 'Chat (Ctrl+Shift+2)' }).click();
  // 打开指定网络研讨会聊天 / Open the webinar chat.
  await page.getByTestId('simple-collab-dnd-rail').getByText('Webinar-oneTset').click();
  // 展开更多选项卡 / Expand more tabs.
  await page.getByRole('tab', { name: 'more tabs.' }).click();
  // 打开问答 / Open Q&A.
  await page.getByText('Q&A').click();
  // 开始撰写问答评论 / Start a Q&A comment.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('button', { name: 'Write a comment' }).click();
  // 输入问答评论 / Enter a Q&A comment.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('textbox', { name: 'Write a comment' }).fill('33333');
  // 发布问答评论 / Post the Q&A comment.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('button', { name: 'Post', exact: true }).click();
});