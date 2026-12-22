// ======================================================
// Night Lab 4-Scene Story Player for Kead (student_01)
// ======================================================
// Self-contained story state & UI controller so app.js stays lean.
// Coordinates character switching, Night Lab scene/lighting, poses,
// expressions, real GLB clothing checks, transform-controller, and Camera Flash.

const LAB_COAT_REGEX = /(labcoat|lab_coat|coat|jacket|outer)/i;

export const STORY_SCENES = Object.freeze([
  {
    id: 'scene_1',
    shortLabel: 'ฉาก 1',
    title: 'ฉาก 1 · ข้อเสนอลับยามวิกาล (21:30 น.)',
    steps: [
      {
        id: 's1_main',
        label: '21:30 น. เผชิญหน้า',
        form: 'normal',
        pose: 'lab_skeptic',
        expression: 'normal',
        softDim: false,
        showLabCoatIfPresent: true,
        dialogue: 'ล็อกประตูทำไมเนี่ยวิน มีเรื่องอะไรหรือเปล่า? หน้ากากไม้เหรอ ไปขุดมาจากตลาดของเก่าแถวไหนเนี่ย'
      }
    ]
  },
  {
    id: 'scene_2',
    shortLabel: 'ฉาก 2',
    title: 'ฉาก 2 · ข้อตกลงก่อนสี่ทุ่ม',
    steps: [
      {
        id: 's2_phone',
        label: '📞 โทรหาพี่เอก',
        form: 'normal',
        pose: 'lab_phone',
        expression: 'normal',
        softDim: true,
        showLabCoatIfPresent: true,
        dialogue: 'วันนี้คงออกช้านิดหนึ่งนะพี่เอก...'
      },
      {
        id: 's2_tease',
        label: '😏 ตกลง 10 วินาที',
        form: 'normal',
        pose: 'lab_tease',
        expression: 'normal',
        softDim: true,
        showLabCoatIfPresent: true,
        dialogue: 'โอเค แปะหน้าแค่สิบวินาทีพอนะ พรุ่งนี้เลี้ยงบุฟเฟต์โรงแรมด้วย!'
      }
    ]
  },
  {
    id: 'scene_3',
    shortLabel: 'ฉาก 3',
    title: 'ฉาก 3 · พายุสีเขียวหลังสี่ทุ่ม',
    steps: [
      {
        id: 's3_transform',
        label: '🌪️ แปลงร่างพายุสีเขียว',
        form: 'normal',
        pose: 'mask_shock',
        expression: 'normal',
        softDim: false,
        triggerTransform: true,
        dialogue: 'อะไรเนี่ย เอาไม่ออก! ช่วยด้วยวิน!',
        postTransformPose: 'mask_reveal',
        postTransformHideLabCoat: true,
        postTransformDialogue: 'เมื่อกี้... มันเกิดบ้าอะไรขึ้นเนี่ยวิน...'
      },
      {
        id: 's3_aftermath',
        label: '💚 หลังพายุสงบ',
        form: 'mask',
        pose: 'mask_reveal',
        expression: 'normal',
        softDim: false,
        hideLabCoatIfPresent: true,
        dialogue: 'เมื่อกี้... มันเกิดบ้าอะไรขึ้นเนี่ยวิน...'
      }
    ]
  },
  {
    id: 'scene_4',
    shortLabel: 'ฉาก 4',
    title: 'ฉาก 4 · การตรวจพิสูจน์ใต้แสงแฟลช',
    steps: [
      {
        id: 's4_reveal',
        label: '✨ ประชันสายตา',
        form: 'mask',
        pose: 'mask_reveal',
        expression: 'normal',
        softDim: false,
        preserveDress: true,
        dialogue: 'มองตาค้างขนาดนั้น อีกนิดน้ำลายแกคงหยดเปื้อนพื้นแล็บฉันแล้วมั้ง'
      },
      {
        id: 's4_flash',
        label: '⚡ ยิงแฟลชกล้อง',
        form: 'mask',
        pose: 'flash_startled',
        expression: 'normal',
        softDim: false,
        preserveDress: true,
        fireFlash: true,
        dialogue: 'ให้เวลาดูแค่สองนาทีเท่านั้นนะ...'
      }
    ]
  }
]);

function toggleLabCoatMeshIfPresent(clothing, visible) {
  if (!clothing || !Array.isArray(clothing.items)) return false;
  let touched = false;
  for (const item of clothing.items) {
    const keyMatch = LAB_COAT_REGEX.test(item.key || '');
    const meshMatch = Array.isArray(item.meshes) && item.meshes.some((m) => LAB_COAT_REGEX.test(m.name || ''));
    if (keyMatch || meshMatch) {
      clothing.setItemVisible(item.key, visible);
      touched = true;
    }
  }
  return touched;
}

export function createStoryPlayer({
  panelEl,
  toggleBtnEl,
  closeBtnEl,
  sceneTabsEl,
  subStepsEl,
  titleEl,
  resetBtnEl,
  sceneToggleBtnEl,
  flashBtnEl,
  api
}) {
  let open = false;
  let activeSceneId = null;
  let activeStepId = null;
  let pendingPostTransform = null;
  let transformStartTimer = null;

  function clearPendingTransform() {
    if (transformStartTimer) {
      clearTimeout(transformStartTimer);
      transformStartTimer = null;
    }
    pendingPostTransform = null;
  }

  function renderUI() {
    if (panelEl) {
      panelEl.classList.toggle('open', open);
      panelEl.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    if (toggleBtnEl) {
      toggleBtnEl.classList.toggle('open', open);
      toggleBtnEl.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    const activeScene = STORY_SCENES.find((s) => s.id === activeSceneId) || null;
    if (titleEl) {
      titleEl.textContent = activeScene ? activeScene.title : 'เลือกฉากเนื้อเรื่อง (Night Lab)';
    }

    if (sceneTabsEl) {
      sceneTabsEl.querySelectorAll('.story-scene-btn').forEach((btn) => {
        const isActive = btn.dataset.storyScene === activeSceneId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }

    if (subStepsEl) {
      subStepsEl.textContent = '';
      if (activeScene && activeScene.steps.length > 1) {
        subStepsEl.hidden = false;
        for (const step of activeScene.steps) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `story-substep-btn${step.id === activeStepId ? ' active' : ''}`;
          btn.textContent = step.label;
          btn.addEventListener('click', () => playScene(activeScene.id, step.id));
          subStepsEl.appendChild(btn);
        }
      } else {
        subStepsEl.hidden = true;
      }
    }

    if (sceneToggleBtnEl) {
      const isLab = api.getScenePreset() === 'night_lab';
      sceneToggleBtnEl.classList.toggle('active', isLab);
      sceneToggleBtnEl.setAttribute('aria-pressed', isLab ? 'true' : 'false');
      const labelEl = sceneToggleBtnEl.querySelector('.story-scene-mode-label');
      if (labelEl) labelEl.textContent = isLab ? 'ฉาก: Night Lab' : 'ฉาก: Studio';
    }
  }

  function setOpen(nextOpen) {
    open = !!nextOpen;
    renderUI();
  }

  async function playScene(sceneId, stepId = null) {
    const sceneDef = STORY_SCENES.find((s) => s.id === sceneId);
    if (!sceneDef) return;
    const step = (stepId && sceneDef.steps.find((st) => st.id === stepId)) || sceneDef.steps[0];
    if (!step) return;

    clearPendingTransform();
    if (api.isTransforming()) {
      api.cancelTransform();
    }

    // 1. Ensure Kead (student_01) is active
    await api.ensureCharacter('student_01');

    // 2. Switch scene preset to Night Lab & configure lighting mood
    api.setScenePreset('night_lab', { softDim: !!step.softDim });

    // 3. Switch form cleanly
    api.setForm(step.form);

    // 4. Apply clothing visibility only for real meshes (never auto-strip dress in Scene 4)
    const formObj = api.getActiveFormObj();
    if (formObj?.clothing) {
      if (step.showLabCoatIfPresent) {
        toggleLabCoatMeshIfPresent(formObj.clothing, true);
      }
      if (step.hideLabCoatIfPresent) {
        toggleLabCoatMeshIfPresent(formObj.clothing, false);
      }
      if (step.preserveDress) {
        // Keep dress visible if present, user can still toggle via Clothing Toggle
        for (const item of formObj.clothing.items) {
          if (item.key === 'bustier' || item.key === 'skirt') {
            formObj.clothing.setItemVisible(item.key, true);
          }
        }
      }
      api.refreshClothingUI?.();
    }

    // 5. Apply pose & expression
    api.setExpression(step.expression || 'normal');
    api.setPose(step.pose);

    activeSceneId = sceneDef.id;
    activeStepId = step.id;
    renderUI();

    // 6. Display scene dialogue in speech box
    api.showDialogue(step.dialogue, step.form);

    // 7. Special step triggers: Camera Flash or Green Storm Transformation
    if (step.fireFlash) {
      api.triggerCameraFlash();
      api.spawnSfx?.('แชะ!! ⚡', 'sfx-mask');
    }

    if (step.triggerTransform) {
      pendingPostTransform = {
        pose: step.postTransformPose || 'mask_reveal',
        hideLabCoat: !!step.postTransformHideLabCoat,
        dialogue: step.postTransformDialogue || ''
      };
      // Brief beat in mask_shock so the player sees Kead's shock before the green storm launches
      transformStartTimer = setTimeout(() => {
        transformStartTimer = null;
        if (!pendingPostTransform) return;
        api.startMaskTransform();
      }, 950);
    }
  }

  function handleTransformComplete(finalForm) {
    if (!pendingPostTransform || finalForm !== 'mask') return false;
    const followUp = pendingPostTransform;
    pendingPostTransform = null;

    const formObj = api.getActiveFormObj();
    if (followUp.hideLabCoat && formObj?.clothing) {
      toggleLabCoatMeshIfPresent(formObj.clothing, false);
      api.refreshClothingUI?.();
    }
    api.setExpression('normal');
    api.setPose(followUp.pose);
    if (followUp.dialogue) {
      api.showDialogue(followUp.dialogue, 'mask');
    }
    renderUI();
    return true;
  }

  function resetToStudio() {
    clearPendingTransform();
    if (api.isTransforming()) {
      api.cancelTransform();
    }
    activeSceneId = null;
    activeStepId = null;
    api.setScenePreset('studio', { softDim: false });
    api.setForm('normal');
    api.setExpression('normal');
    api.setPose('idle');
    api.resetCamera?.();
    api.showToast?.('🎬 กลับฉากสตูดิโอเรียบร้อยแล้ว', 'ok', 2000);
    renderUI();
  }

  // Wire panel controls
  if (sceneTabsEl) {
    sceneTabsEl.textContent = '';
    for (const sc of STORY_SCENES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'story-scene-btn';
      btn.dataset.storyScene = sc.id;
      btn.textContent = sc.shortLabel;
      btn.title = sc.title;
      btn.addEventListener('click', () => playScene(sc.id));
      sceneTabsEl.appendChild(btn);
    }
  }

  closeBtnEl?.addEventListener('click', () => setOpen(false));
  resetBtnEl?.addEventListener('click', () => resetToStudio());

  sceneToggleBtnEl?.addEventListener('click', () => {
    const next = api.getScenePreset() === 'night_lab' ? 'studio' : 'night_lab';
    api.setScenePreset(next, { softDim: false });
    api.showToast?.(next === 'night_lab' ? '🌙 สลับเป็นฉาก Night Lab' : '🎬 สลับเป็นฉาก Studio', 'info', 1800);
    renderUI();
  });

  flashBtnEl?.addEventListener('click', () => {
    api.triggerCameraFlash();
    api.spawnSfx?.('แชะ!! ⚡', api.getForm() === 'mask' ? 'sfx-mask' : '');
  });

  renderUI();

  return {
    isOpen: () => open,
    setOpen,
    playScene,
    resetToStudio,
    handleTransformComplete,
    syncUI: renderUI
  };
}
