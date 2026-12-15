import { test, expect } from '@playwright/test';

test.use({
  locale: 'en-US'
});

test('test', async ({ page }) => {
  // 打开 Teams / Open Teams.
  await page.goto('https://gov.teams.microsoft.us/v2');
  // 聚焦账号输入框 / Focus the account input.
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).click();
  // 输入登录账号 / Enter the sign-in account.
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).fill('TarunAdmin@teamseugcch4.onmicrosoft.us');
  // 进入下一步 / Continue to the next sign-in step.
  await page.getByRole('button', { name: 'Next' }).click();
  // 聚焦密码输入框 / Focus the password input.
  await page.getByRole('textbox', { name: 'Enter the password for' }).click();
  // 输入登录密码 / Enter the sign-in password.
  await page.getByRole('textbox', { name: 'Enter the password for' }).fill('');
  // 提交登录 / Submit sign-in.
  await page.getByRole('button', { name: 'Sign in' }).click();
  // 勾选不再显示此提示 / Select Don't show this again.
  await page.getByRole('checkbox', { name: 'Don\'t show this again' }).check();
  // 确认保持登录 / Confirm staying signed in.
  await page.getByRole('button', { name: 'Yes' }).click();
  // 再次打开 Teams / Open Teams again.
  await page.goto('https://gov.teams.microsoft.us/v2');
  // Teams 已打开 / Teams is opened.

  // 点击聊天分组 / Click the Chats group.
  await page.getByTestId('simple-collab-dnd-rail').getByText('Chats').click();
  // 切换最近聊天分组的展开状态 / Toggle the Recent chats group.
  await page.locator('[id="b6ac5fe1-bd3e-434d-a0bd-5cdb549fe92d~66508a08-94d7-4ebe-a4e9-716fe8284303~RecentChats"] > .fui-TreeItemLayout__expandIcon > .___12fm75w').click();
  // 点击收藏分组 / Click the Favorites group.
  await page.getByRole('treeitem', { name: 'Favorites' }).click();
  // 切换收藏分组的展开状态 / Toggle the Favorites group.
  await page.locator('[id="b6ac5fe1-bd3e-434d-a0bd-5cdb549fe92d~66508a08-94d7-4ebe-a4e9-716fe8284303~Favorites"] > .fui-TreeItemLayout__expandIcon > .___12fm75w').click();
  // 切换团队和频道分组 / Toggle the Teams and channels group.
  await page.getByRole('treeitem', { name: 'Teams and channels', exact: true }).click();
  // 再次切换团队和频道分组 / Toggle the Teams and channels group again.
  await page.getByRole('treeitem', { name: 'Teams and channels', exact: true }).click();
  // 打开日历 / Open Calendar.
  await page.getByRole('button', { name: 'Calendar' }).click();
  // 打开日历更多选项 / Open Calendar More options.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('toolbar', { name: 'Calendar toolbar' }).getByRole('button', { name: 'More options' }).click();
  // 打开日历设置 / Open Calendar settings.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByText('Calendar settings').click();
  // 打开工作时间和地点选项卡 / Open Work hours and location.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('tab', { name: 'Work hours and location' }).click();
  // 点击第二个匹配的图标控件 / Click the second matching icon control.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByText('').nth(1).click();
  // 取消选择星期一 / Deselect Monday.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('checkbox', { name: 'Monday' }).uncheck();
  // 打开星期五开始时间选项 / Open Friday Start time options.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Friday Start time' }).click();
  // 选择上午八点半 / Select 8:30 AM.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('option', { name: '8:30 AM' }).click();
  // 打开星期五结束时间选项 / Open Friday End time options.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Friday End time' }).click();
  // 选择下午五点半 / Select 5:30 PM.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('option', { name: '5:30 PM' }).click();
  // 点击当前已勾选的复选框 / Click the currently checked checkbox.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().locator('.ms-Checkbox.is-checked.is-enabled.oj3Dy > .ms-Checkbox-label > .ms-Checkbox-checkbox > .ms-Checkbox-checkmark').click();
  // 关闭工作地点显示选项 / Turn off the work location visibility option.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('checkbox', { name: 'Show work location on my' }).uncheck();
  // 保存工作时间和地点设置 / Save work hours and location settings.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Save' }).click();
  // 再次点击第二个匹配的图标控件 / Click the second matching icon control again.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByText('').nth(1).click();
  // 选择星期一 / Select Monday.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('checkbox', { name: 'Monday' }).check();
  // 重新打开星期五开始时间选项 / Reopen Friday Start time options.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Friday Start time' }).click();
  // 选择上午八点 / Select 8:00 AM.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('option', { name: '8:00 AM' }).click();
  // 重新打开星期五结束时间选项 / Reopen Friday End time options.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Friday End time' }).click();
  // 选择下午五点 / Select 5:00 PM.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('option', { name: '5:00 PM' }).click();
  // 点击匹配的复选框 / Click the matching checkbox.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().locator('.ms-Checkbox.is-enabled.oj3Dy > .ms-Checkbox-label > .ms-Checkbox-checkbox').click();
  // 开启工作地点显示选项 / Turn on the work location visibility option.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('checkbox', { name: 'Show work location on my' }).check();
  // 打开组织内人员的地点可见性选项 / Open location visibility options for people in the organization.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('combobox', { name: 'People in my organization' }).click();
  // 允许查看大致地点 / Allow viewing the general location.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('option', { name: 'Can view general location (' }).click();
  // 保存工作地点设置 / Save work location settings.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Save' }).click();
  // 关闭日历设置 / Close Calendar settings.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Close settings' }).click();
  // 打开第二个新建活动入口 / Open the second Create a new event control.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Create a new event.' }).nth(1).click();
  // 选择创建网络研讨会 / Select Webinar.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByText('Webinar').click();
  // 聚焦活动标题输入框 / Focus the event title input.
  await page.getByRole('textbox', { name: 'Add event title' }).click();
  // 输入活动标题 / Enter the event title.
  await page.getByRole('textbox', { name: 'Add event title' }).fill('Webinar11111111');
  // 保存网络研讨会 / Save the webinar.
  await page.getByRole('button', { name: 'Save' }).click();
  // 打开 Teams 云端页面 / Open the Teams cloud page.
  await page.goto('https://teams.cloud.microsoft/');
  // 打开站点发布操作 / Open Publish site.
  await page.getByRole('button', { name: 'Publish site' }).click();
  // 确认发布 / Confirm publication.
  await page.getByRole('button', { name: 'Publish' }).click();
  // 关闭当前界面 / Close the current view.
  await page.getByRole('button', { name: 'Close' }).click();
  // 再次关闭当前界面 / Close the current view again.
  await page.getByRole('button', { name: 'Close' }).click();
  // 返回日历 / Return to Calendar.
  await page.getByRole('button', { name: 'Calendar' }).click();
  // 打开指定网络研讨会活动 / Open the specified webinar event.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByRole('button', { name: 'Webinar11111111, 10:00 AM to' }).click();
  // 再次打开 Teams 云端页面 / Open the Teams cloud page again.
  await page.goto('https://teams.cloud.microsoft/');
  // 点击活动聊天入口 / Click the event Chat entry.
  await page.locator('iframe[name="embedded-page-container"]').contentFrame().getByText('Chat').click();
  // 点击段落区域 / Click the paragraph area.
  await page.getByRole('paragraph').click();
  // 展开更多选项卡 / Expand more tabs.
  await page.getByRole('tab', { name: 'more tabs.' }).click();
  // 打开问答 / Open Q&A.
  await page.getByText('Q&A').click();
  // 开始创建问答帖子 / Start creating a Q&A post.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('button', { name: 'Create post' }).click();
  // 输入问答帖子内容 / Enter the Q&A post content.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('textbox', { name: 'Share updates or start a' }).fill('11111\n\n');
  // 发布问答帖子 / Publish the Q&A post.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('button', { name: 'Post', exact: true }).click();
  // 点击问答内容区域 / Click the Q&A region.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('region').click();
  // 开始撰写问答评论 / Start writing a Q&A comment.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('button', { name: 'Write a comment' }).click();
  // 聚焦评论编辑区域 / Focus the comment editing area.
  await page.locator('iframe[title="Q&A"]').contentFrame().locator('.rooster-217 > div').click();
  // 输入问答评论内容 / Enter the Q&A comment.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('textbox', { name: 'Write a comment' }).fill('222222');
  // 发布问答评论 / Post the Q&A comment.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('button', { name: 'Post', exact: true }).click();
  // 打开指定回复的更多回应 / Open More reactions for the specified reply.
  await page.locator('iframe[title="Q&A"]').contentFrame().getByRole('group', { name: 'Reply from MOD Administrator,' }).getByLabel('More reactions').click();
  // 选择第十五项中的回应图标 / Select the reaction icon in the fifteenth item.
  await page.locator('iframe[title="Q&A"]').contentFrame().locator('li:nth-child(15) > .fui-MenuItem > .fui-MenuItem__content > .___1ik20fk > .ms-Image > .ms-Image-image').click();
  // 切换聊天分组 / Toggle the Chats group.
  await page.getByRole('treeitem', { name: 'Chats' }).click();
  // 再次切换聊天分组 / Toggle the Chats group again.
  await page.getByRole('treeitem', { name: 'Chats' }).click();
  // 打开指定网络研讨会聊天 / Open the specified webinar chat.
  await page.getByRole('treeitem', { name: 'Meeting chat Webinar11111111' }).click();
  // 打开设置及更多菜单 / Open Settings and more.
  await page.getByRole('button', { name: 'Settings and more, new' }).click();
  // 打开设置 / Open Settings.
  await page.getByText('Settings').click();
  // 打开常规设置 / Open General settings.
  await page.getByRole('tab', { name: 'General' }).click();
  // 打开外出自动回复设置 / Open out-of-office settings.
  await page.getByTestId('openOofSettingsDialogBtn').click();
  // 开启自动回复 / Turn on automatic replies.
  await page.getByTestId('automatic-toggle').check();
  // 聚焦内部自动回复输入框 / Focus the internal reply input.
  await page.getByTestId('internal-message-textarea').click();
  // 输入内部自动回复内容 / Enter the internal automatic reply.
  await page.getByTestId('internal-message-textarea').fill('333333');
  // 启用指定时段发送回复 / Enable replies during a specified time period.
  await page.getByTestId('send-reply-during-time-period-checkbox-checkbox').check();
  // 保存自动回复设置 / Save automatic reply settings.
  await page.getByRole('button', { name: 'Save' }).click();
  // 重新打开外出设置 / Reopen out-of-office settings.
  await page.getByTestId('openOofSettingsDialogBtn').click();
  // 关闭自动回复 / Turn off automatic replies.
  await page.getByTestId('automatic-toggle').uncheck();
  // 保存关闭后的自动回复设置 / Save the disabled automatic reply setting.
  await page.getByRole('button', { name: 'Save' }).click();
  // 打开个人资料菜单 / Open the profile menu.
  await page.getByRole('button', { name: 'Your profile, status Available' }).click();
  // 点击第三个匹配的可用状态项 / Click the third matching Available status item.
  await page.locator('span').filter({ hasText: 'Available' }).nth(2).click();
  // 将状态设为马上回来 / Set the status to Be right back.
  await page.getByText('Be right back').click();
  // 点击暂停通知选项 / Click Pause notifications.
  await page.locator('span').filter({ hasText: 'Pause notifications' }).first().click();
  // 点击计划到办公室选项 / Click Planned in the office.
  await page.getByText('Planned in the office').click();
  // 点击远程工作选项 / Click Remote.
  await page.locator('span').filter({ hasText: 'Remote' }).first().click();
  // 点击正在远程工作选项 / Click Working remotely.
  await page.getByText('Working remotely').click();
  // 点击第三个匹配的办公室选项 / Click the third matching Office option.
  await page.locator('span').filter({ hasText: 'Office' }).nth(2).click();
  // 点击在办公室选项 / Click In the office.
  await page.locator('span').filter({ hasText: 'In the office' }).first().click();
  // 清除工作地点 / Clear the work location.
  await page.getByText('Clear work location').click();
  // 打开 Places / Open Places.
  await page.getByRole('button', { name: 'Places' }).click();
  // 进入人员页面 / Go to People.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Go to People' }).click();
  // 点击十月二十六日的工作安排 / Click the October 26 work schedule.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Mon26October 26, My work').click();
  // 打开探索选项卡 / Open Explore.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('tab', { name: 'Explore' }).click();
  // 再次点击探索选项卡 / Click Explore again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('tab', { name: 'Explore' }).click();
  // 第三次点击探索选项卡 / Click Explore a third time.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('tab', { name: 'Explore' }).click();
  // 打开员工模式菜单 / Open the Employee mode menu.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Employee' }).click();
  // 切换为管理员模式 / Switch to Admin mode.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Admin').click();
  // 选择指定建筑节点 / Select the specified building node.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('treeitem', { name: '11111111111111' }).click();
  // 选择楼层节点 / Select the floor node.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('treeitem', { name: '楼层' }).click();
  // 选择地区节点 / Select the section node.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('treeitem', { name: '地区' }).click();
  // 打开指定建筑的更多选项 / Open More options for the specified building.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 11111111111111' }).click();
  // 查看建筑信息 / View the building.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('View building').click();
  // 关闭建筑信息 / Close the building view.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close' }).click();
  // 重新打开建筑更多选项 / Reopen the building options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 11111111111111' }).click();
  // 编辑建筑属性 / Edit building properties.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit properties').click();
  // 聚焦建筑描述输入框 / Focus the building description input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Description' }).click();
  // 输入建筑描述 / Enter the building description.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Description' }).fill('222');
  // 保存建筑属性 / Save building properties.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Save' }).click();
  // 选择楼层一 / Select floor one.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('treeitem', { name: '楼层1', exact: true }).click();
  // 打开楼层更多选项 / Open the floor options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 楼层' }).click();
  // 查看楼层信息 / View the floor.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('View floor').click();
  // 关闭楼层信息 / Close the floor view.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close', exact: true }).click();
  // 重新打开楼层更多选项 / Reopen the floor options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 楼层' }).click();
  // 编辑楼层属性 / Edit floor properties.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit properties').click();
  // 聚焦楼层描述输入框 / Focus the floor description input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Description' }).click();
  // 输入楼层描述 / Enter the floor description.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Description' }).fill('222');
  // 保存楼层属性 / Save floor properties.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Save' }).click();
  // 点击匹配的图标容器 / Click the matching icon container.
  await page.locator('iframe[title="Places"]').contentFrame().locator('div').filter({ hasText: /^$/ }).click();
  // 打开地区更多选项 / Open the section options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 地区' }).click();
  // 选择地区一 / Select section one.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('treeitem', { name: '地区1', exact: true }).click();
  // 再次打开地区更多选项 / Open the section options again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 地区' }).click();
  // 查看地区信息 / View the section.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('View section').click();
  // 关闭地区信息 / Close the section view.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close' }).click();
  // 重新打开地区更多选项 / Reopen the section options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 地区' }).click();
  // 编辑地区属性 / Edit section properties.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit properties').click();
  // 聚焦地区描述输入框 / Focus the section description input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Description' }).click();
  // 输入地区描述 / Enter the section description.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Description' }).fill('222');
  // 保存地区属性 / Save section properties.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Save' }).click();
  // 点击第二个匹配的图标 / Click the second matching icon.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('').nth(1).click();
  // 打开房间更多选项 / Open the room options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 房间' }).click();
  // 打开房间属性编辑界面 / Open the room property editor.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit properties').click();
  // 关闭房间属性编辑界面 / Close the room property editor.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close', description: 'Close' }).click();
  // 重新打开房间更多选项 / Reopen the room options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 房间' }).click();
  // 打开房间预订设置 / Open room reservation settings.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit reservation settings').click();
  // 关闭房间预订设置 / Close room reservation settings.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close', description: 'Close' }).click();
  // 打开桌位池更多选项 / Open the desk pool options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 桌位池' }).click();
  // 打开桌位池属性编辑界面 / Open the desk pool property editor.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit properties').click();
  // 关闭桌位池属性编辑界面 / Close the desk pool property editor.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close', description: 'Close' }).click();
  // 点击桌位池 / Click the desk pool.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('桌位池').click();
  // 选择地区一楼层一的办公桌节点 / Select the desk node in section one on floor one.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('treeitem', { name: '办公桌 地区1 楼层1' }).click();
  // 再次打开桌位池更多选项 / Open the desk pool options again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 桌位池' }).click();
  // 打开桌位池预订设置 / Open desk pool reservation settings.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit reservation settings').click();
  // 编辑桌位池空间 / Edit the desk pool space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Edit space' }).click();
  // 点击匹配的空间编辑控件 / Click the matching space editing control.
  await page.locator('iframe[title="Places"]').contentFrame().locator('.rl76ifk').click();
  // 关闭桌位池空间编辑界面 / Close the desk pool space editor.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close', description: 'Close' }).click();
  // 打开办公桌更多选项 / Open the desk options.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 办公桌' }).click();
  // 打开办公桌预订设置 / Open desk reservation settings.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Edit reservation settings').click();
  // 编辑办公桌空间 / Edit the desk space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Edit space' }).click();
  // 关闭办公桌空间编辑界面 / Close the desk space editor.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close', description: 'Close' }).click();
  // 关闭当前 Places 界面 / Close the current Places view.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close' }).click();
  // 打开新建菜单 / Open Create new.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create new' }).click();
  // 选择新建建筑 / Select Building.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Building', { exact: true }).click();
  // 输入建筑名称 / Enter the building name.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Building name' }).fill('222222');
  // 创建建筑 / Create the building.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create' }).click();
  // 再次打开新建菜单 / Open Create new again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create new' }).click();
  // 选择新建楼层 / Select Floor.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Floor', { exact: true }).click();
  // 聚焦楼层名称输入框 / Focus the floor name input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Floor name' }).click();
  // 输入楼层名称 / Enter the floor name.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Floor name' }).fill('333333');
  // 创建楼层 / Create the floor.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create' }).click();
  // 打开新建菜单以创建地区 / Open Create new for a section.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create new' }).click();
  // 选择新建地区 / Select Section.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Section').click();
  // 聚焦地区名称输入框 / Focus the section name input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Section name' }).click();
  // 输入地区名称 / Enter the section name.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Section name' }).fill('444444');
  // 创建地区 / Create the section.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create' }).click();
  // 打开新建菜单以创建房间 / Open Create new for a room.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create new' }).click();
  // 选择新建房间 / Select Room.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Room').click();
  // 聚焦房间名称输入框 / Focus the room name input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Room name' }).click();
  // 输入房间名称 / Enter the room name.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Room name' }).fill('555555');
  // 创建房间 / Create the room.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create' }).click();
  // 打开新建菜单以创建桌位池 / Open Create new for a desk pool.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create new' }).click();
  // 选择新建桌位池 / Select Desk pool.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Desk pool').click();
  // 聚焦桌位池名称输入框 / Focus the desk pool name input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Desk pool name' }).click();
  // 输入桌位池名称 / Enter the desk pool name.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Desk pool name' }).fill('66666');
  // 创建桌位池 / Create the desk pool.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create' }).click();
  // 打开新建菜单以创建办公桌 / Open Create new for a desk.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create new' }).click();
  // 选择新建办公桌 / Select Desk.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Desk', { exact: true }).click();
  // 聚焦办公桌名称输入框 / Focus the desk name input.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Desk name' }).click();
  // 输入办公桌名称 / Enter the desk name.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('textbox', { name: 'Desk name' }).fill('77777');
  // 创建办公桌 / Create the desk.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Create' }).click();
  // 选择指定空间节点 / Select the specified space node.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('treeitem', { name: '222222', exact: true }).click();
  // 打开名称为 77777 的空间更多选项 / Open options for space 77777.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 77777' }).click();
  // 选择删除该空间 / Select Delete for this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Delete').click();
  // 确认删除该空间 / Confirm deleting this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Yes, delete' }).click();
  // 打开名称为 66666 的空间更多选项 / Open options for space 66666.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 66666' }).click();
  // 选择删除该空间 / Select Delete for this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Delete', { exact: true }).click();
  // 确认删除该空间 / Confirm deleting this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Yes, delete' }).click();
  // 再次打开名称为 66666 的空间更多选项 / Open options for space 66666 again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 66666' }).click();
  // 点击主内容区域 / Click the main content area.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('main', { name: 'Main Content' }).click();
  // 打开名称为 555555 的空间更多选项 / Open options for space 555555.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 555555' }).click();
  // 再次点击该空间的更多选项 / Click this space's options again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 555555' }).click();
  // 选择删除该空间 / Select Delete for this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Delete', { exact: true }).click();
  // 确认删除该空间 / Confirm deleting this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Yes, delete' }).click();
  // 打开名称为 444444 的空间更多选项 / Open options for space 444444.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 444444' }).click();
  // 选择删除该空间 / Select Delete for this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Delete', { exact: true }).click();
  // 确认删除该空间 / Confirm deleting this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Yes, delete' }).click();
  // 打开名称为 333333 的空间更多选项 / Open options for space 333333.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for 333333' }).click();
  // 选择删除该空间 / Select Delete for this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Delete', { exact: true }).click();
  // 确认删除该空间 / Confirm deleting this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Yes, delete' }).click();
  // 打开匹配空间的更多选项 / Open options for the matching space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'More options for' }).click();
  // 选择删除该空间 / Select Delete for this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Delete', { exact: true }).click();
  // 确认删除该空间 / Confirm deleting this space.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Yes, delete' }).click();
  // 打开管理员模式菜单 / Open the Admin mode menu.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Admin' }).click();
  // 切换为员工模式 / Switch to Employee mode.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Employee').click();
  // 返回探索选项卡 / Return to Explore.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('tab', { name: 'Explore' }).click();
  // 打开建筑列表 / Open the building list.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('combobox', { name: 'List of buildings' }).click();
  // 选择指定建筑 / Select the specified building.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('11111111111111').click();
  // 开始查找房间 / Start finding a room.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Find a room' }).click();
  // 聚焦房间搜索框 / Focus the room search box.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('combobox', { name: 'Search for rooms' }).click();
  // 启用房间筛选 / Enable the Rooms filter.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Filter by Rooms unselected' }).click();
  // 取消房间筛选 / Disable the Rooms filter.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Filter by Rooms selected' }).click();
  // 选择房间 / Select the room.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('房间').click();
  // 预订所选房间 / Reserve the selected room.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Reserve' }).click();
  // 完成预订流程 / Finish the reservation flow.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Done' }).click();
  // 再次开始查找房间 / Start finding a room again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Find a room' }).click();
  // 再次聚焦房间搜索框 / Focus the room search box again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('combobox', { name: 'Search for rooms' }).click();
  // 再次启用房间筛选 / Enable the Rooms filter again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Filter by Rooms unselected' }).click();
  // 点击匹配的查找控件 / Click the matching search control.
  await page.locator('iframe[title="Places"]').contentFrame().locator('.orIyb').click();
  // 再次取消房间筛选 / Disable the Rooms filter again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Filter by Rooms selected' }).click();
  // 点击空间搜索结果列表 / Click the space results list.
  await page.locator('iframe[title="Places"]').contentFrame().getByLabel('Space results list').click();
  // 重新聚焦房间搜索框 / Refocus the room search box.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('combobox', { name: 'Search for rooms' }).click();
  // 启用房间筛选 / Enable the Rooms filter.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Filter by Rooms unselected' }).click();
  // 再次点击空间搜索结果列表 / Click the space results list again.
  await page.locator('iframe[title="Places"]').contentFrame().getByLabel('Space results list').click();
  // 打开建筑搜索结果 / Open the building search results.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Open 130 buildings found' }).click();
  // 选择指定测试建筑 / Select the specified test building.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('Test Building 0f880957').click();
  // 再次打开建筑搜索结果 / Open the building search results again.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Open 130 buildings found' }).click();
  // 选择指定建筑选项 / Select the specified building option.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('option', { name: '11111111111111, level' }).click();
  // 聚焦房间搜索框 / Focus the room search box.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('combobox', { name: 'Search for rooms' }).click();
  // 从搜索候选列表选择房间 / Select the room from the picker list.
  await page.locator('iframe[title="Places"]').contentFrame().locator('#picker-listboxr1oi').getByText('房间').click();
  // 预订所选房间 / Reserve the selected room.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Reserve' }).click();
  // 完成本次预订 / Finish this reservation.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Done' }).click();
  // 重新打开房间查找界面 / Reopen the room finder.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Find a room' }).click();
  // 聚焦房间搜索框 / Focus the room search box.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('combobox', { name: 'Search for rooms' }).click();
  // 点击匹配的房间条目 / Click the matching room entry.
  await page.locator('iframe[title="Places"]').contentFrame().getByText('房间').click();
  // 关闭当前 Places 界面 / Close the current Places view.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Close' }).click();
  // 执行地点签到 / Check into the location.
  await page.locator('iframe[title="Places"]').contentFrame().getByRole('button', { name: 'Check into location' }).click();
  // 关闭当前 Teams 界面 / Close the current Teams view.
  await page.getByRole('button', { name: 'Close' }).click();
  // 打开 Planner / Open Planner.
  await page.getByRole('button', { name: 'Planner' }).click();
  // 查看我的计划 / Open My plans.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('left-nav-option-myplans').click();
  // 打开计划 / Open the plan.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('open-button').click();
  // 点击 V-Team 列表 / Click the V-Team list.
  await page.locator('iframe[title="Planner"]').contentFrame().getByRole('list', { name: 'V-Team', exact: true }).click();
  // 切换任务聊天面板 / Toggle the task chat panel.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('task-editor-chat-toggle-button').click();
  // 再次切换任务聊天面板 / Toggle the task chat panel again.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('task-editor-chat-toggle-button').click();
  // 点击匹配的任务编辑区域 / Click the matching task editing area.
  await page.locator('iframe[title="Planner"]').contentFrame().locator('.___14r8axn > div').click();
  // 输入任务聊天消息 / Enter the task chat message.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('chat-thread-view').getByRole('textbox').fill('333333');
  // 发送任务聊天消息 / Send the task chat message.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('chatSendButton').click();
  // 关闭任务详情 / Close task details.
  await page.locator('iframe[title="Planner"]').contentFrame().getByTestId('task-editor-dismiss-button').click();
  // 打开 OneDrive / Open OneDrive.
  await page.getByRole('button', { name: 'OneDrive' }).click();
  // 查看我的文件 / Open My files.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'My files' }).click();
  // 重试加载 OneDrive / Retry loading OneDrive.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Retry' }).click();
  // 再次查看我的文件 / Open My files again.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'My files' }).click();
  // 查看共享文件 / Open Shared.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Shared' }).click();
  // 查看收藏文件 / Open Favorites.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Favorites' }).click();
  // 查看文档库 / Open Libraries.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Libraries' }).click();
  // 查看 OneDrive 主页 / Open OneDrive Home.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Home' }).click();
  // 返回我的文件 / Return to My files.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'My files' }).click();
  // 再次重试加载 OneDrive / Retry loading OneDrive again.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Retry' }).click();
  // 重新打开我的文件 / Reopen My files.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'My files' }).click();
  // 返回共享文件 / Return to Shared.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Shared' }).click();
  // 打开文件更多操作 / Open the file actions menu.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Show more actions for this' }).click();
  // 提前监听下载事件 / Start listening for the download event.
  const downloadPromise = page.waitForEvent('download');
  // 下载所选文件 / Download the selected file.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('menuitem', { name: 'Download' }).click();
  // 等待下载事件并获取下载对象 / Wait for the download event and obtain the download object.
  const download = await downloadPromise;
  // 点击指定共享文件条目 / Click the specified shared file entry.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByText('moved-20260611-080843-b4e9f5-graphapitest_6cd4714fThe Landing').click();
  // 重新打开文件更多操作 / Reopen the file actions menu.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Show more actions for this' }).click();
  // 点击文件列表区域 / Click the file list area.
  await page.locator('iframe[title="OneDrive"]').contentFrame().locator('#odList').click();
  // 选择文件行 / Select the file row.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('gridcell', { name: 'Select row ' }).click();
  // 打开所选文件的更多操作 / Open the selected file's actions menu.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Show more actions for this' }).click();
  // 打开指定公司文档库链接 / Open the specified company library link.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('link', { name: 'Deprecated - All Company' }).click();
  // 打开指定父站点条目 / Open the specified parent site entry.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'GVF-parent-site-20260929-083846-75febd' }).click();
  // 选择站点中的文件行 / Select the file row in the site.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('gridcell', { name: 'Select row ' }).click();
  // 打开更多操作菜单 / Open More Actions.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'More Actions' }).click();
  // 打开详细信息窗格 / Open the details pane.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('menu').getByRole('menuitem', { name: 'Open the details pane' }).click();
  // 打开列编辑界面 / Open Edit columns.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Edit columns' }).click();
  // 关闭当前窗格 / Close the current pane.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByLabel('Close').click();
  // 打开应用标签操作 / Open Apply label.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByText('Apply label').click();
  // 打开当前为空的标签选项 / Open the currently empty label selector.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('button', { name: 'Apply label, empty, press' }).click();
  // 展开标签下拉列表 / Expand the label dropdown.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByRole('combobox').click();
  // 选择保留七年的指定标签 / Select the specified seven-year retention label.
  await page.locator('iframe[title="OneDrive"]').contentFrame().getByText('prodTeamsRetain for 7 years').click();
  // 返回聊天 / Return to Chat.
  await page.getByRole('button', { name: 'Chat' }).click();
});