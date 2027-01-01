'use client'

import dynamic from 'next/dynamic'
import {pushDataLayerEvent} from '@/shared/lib/analytics'
import {useCopy} from '@/widgets/ProfileB/copy'
const Workspace = dynamic(()=>import('@/widgets/ProfileB/Workspace'))

import { useSearchParams } from 'next/navigation'
import OtpModal from '@/shared/ui/Modals/OtpModal/OtpModal'
import { TeacherDashboardTutorial } from '@/widgets/Tutorial/TeacherDashboardTutorial'
import ImageCropEditor from '@/widgets/BaseUI/ImageCropEditor/ImageCropEditor'
import { BookmarksModal } from '@/widgets/Forms/ProfileEditForm/BookmarksModal'
import { TranscriptsModal } from '@/widgets/Forms/ProfileEditForm/TranscriptsModal'
import { DashboardCenter } from '@/widgets/Dashboard/DashboardCenter/DashboardCenter'
import { DashboardProfilePanel } from '@/widgets/Dashboard/DashboardProfilePanel/DashboardProfilePanel'
import { DashboardStudentSidebar } from '@/widgets/Dashboard/DashboardStudentSidebar/DashboardStudentSidebar'
import { ProfileSubNav } from '@/shared/ui/ProfileSubNav/ProfileSubNav'
import { useTranslations } from 'next-intl'
import { FC, useCallback, useEffect, useRef, useState } from 'react'
import { useUpdateProfile } from '@/features/hooks/User/useUpdateProfile'
import { toast } from 'sonner'
import { uploadFile } from '@/shared/lib/uploadFile'
import styles from './TeacherDashboard.module.scss'

const LEFT_DEFAULT = 272
const RIGHT_DEFAULT = 296
const COL_MIN = 180
const COL_MAX = 860
const LS_KEY = 'dashboard-col-widths'

function loadWidths(): [number, number] {
  try {
    const s = localStorage.getItem(LS_KEY)
    if (s) {
      const [l, r] = JSON.parse(s)
      return [Number(l) || LEFT_DEFAULT, Number(r) || RIGHT_DEFAULT]
    }
  } catch {}
  return [LEFT_DEFAULT, RIGHT_DEFAULT]
}

interface ProfileData {
  name: string
  email: string
  phone: string | null
  avatarUrl: string | null
  serviceLabels?: string[]
}

interface Props {
  variant?: "A"|"B"
  totalHours?: number
  initialData: ProfileData
  statsId: string
  studentCount: number
  callCount: number
  todayLessons: number
  requiresSubjects?: boolean
  createServiceOnLoad?: boolean
  isVip?: boolean
  vipExpiresAt?: string | null
}

export const TeacherDashboard: FC<Props> = ({ variant="A", totalHours=0, initialData, statsId, studentCount, callCount, todayLessons, requiresSubjects, createServiceOnLoad, isVip = false, vipExpiresAt = null }) => {
  const params = useSearchParams()
  const copy = useCopy()
  const t = useTranslations('dashboard')
  useEffect(()=>{
    pushDataLayerEvent('profile_view_variant',{variant, role:'teacher',forced:new URLSearchParams(location.search).has('profileVariant')})
  },[variant])
  const { mutateAsync: updateProfile } = useUpdateProfile('Teacher')

  // ── Resizable columns ──────────────────────────────────────
  const [leftWidth, setLeftWidth] = useState(LEFT_DEFAULT)
  const [rightWidth, setRightWidth] = useState(RIGHT_DEFAULT)

  useEffect(() => {
    const [l, r] = loadWidths()
    setLeftWidth(l)
    setRightWidth(r)
  }, [])

  const widthsRef = useRef({ left: leftWidth, right: rightWidth })
  // eslint-disable-next-line react-hooks/refs
  widthsRef.current = { left: leftWidth, right: rightWidth }

  const startResize = useCallback((side: 'left' | 'right') => (e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startLeft = widthsRef.current.left
    const startRight = widthsRef.current.right

    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const onMove = (ev: MouseEvent) => {
      const delta = ev.clientX - startX
      if (side === 'left') {
        setLeftWidth(Math.max(COL_MIN, Math.min(COL_MAX, startLeft + delta)))
      } else {
        setRightWidth(Math.max(COL_MIN, Math.min(COL_MAX, startRight - delta)))
      }
    }

    const onUp = () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      localStorage.setItem(LS_KEY, JSON.stringify([widthsRef.current.left, widthsRef.current.right]))
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [])

  const [name, setName] = useState(initialData.name)
  const [phone, setPhone] = useState(initialData.phone ?? '')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialData.avatarUrl)
  const [serviceLabels, setServiceLabels] = useState<string[]>(initialData.serviceLabels ?? [])

  const [personalDirty, setPersonalDirty] = useState(false)
  const [savingPersonal, setSavingPersonal] = useState(false)
  const [savingServices, setSavingServices] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [servicesSuccess, setServicesSuccess] = useState(false)

  const [uploading, setUploading] = useState(false)
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [saved, setSaved] = useState({name, phone, avatarUrl})
  const [cropOpen, setCropOpen] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement | null>(null)

  const [emailModalOpen, setEmailModalOpen] = useState(false)
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const [transcriptsOpen, setTranscriptsOpen] = useState(false)
  const [bookmarksOpen, setBookmarksOpen] = useState(false)
  const [studentsExpanded, setStudentsExpanded] = useState(false)
  const [tabletProfileOpen, setTabletProfileOpen] = useState(false)

  useEffect(() => {
    const header = document.querySelector('header') as HTMLElement | null
    if (!header) return
    header.style.marginBottom = '0'
    return () => { header.style.marginBottom = '' }
  }, [])

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if(variant==='B' && (!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5242880)){
      toast.error(copy('invalidPhoto'))
      e.target.value=''
      return
    }
    const url = URL.createObjectURL(file)
    setCropSrc(url)
    setCropOpen(true)
    e.target.value = ''
  }

  const handleCropSave = async (croppedFile: File) => {
    setCropOpen(false)
    if (cropSrc) URL.revokeObjectURL(cropSrc)
    setCropSrc(null)
    setUploading(true)
    try {
      const url = await uploadFile(croppedFile, 'avatars')
      setAvatarUrl(url)
      setPersonalDirty(true)
    } catch {
      toast.error(t('saveErrorMsg'))
    } finally {setUploading(false)}
  }

  const handleSavePersonal = async () => {
    setSavingPersonal(true)
    setSaveError('')
    setSaveSuccess(false)
    const tid = toast.loading(t('savingShort'))
    try {
      await updateProfile({ name: name.trim(), phone: phone.trim() || null, avatarUrl })
      setPersonalDirty(false)
      setSaved({name, phone, avatarUrl})
      setSaveSuccess(true)
      toast.success(t('saveSuccessShort'), { id: tid })
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('saveErrorMsg')
      setSaveError(msg)
      toast.error(t('saveErrorMsg'), { id: tid })
    } finally {
      setSavingPersonal(false)
    }
  }

  const handleSaveServices = async (labels: string[]) => {
    setSavingServices(true)
    const tid = toast.loading(t('savingShort'))
    try {
      await updateProfile({ serviceLabels: labels })
      setServiceLabels(labels)
      setServicesSuccess(true)
      toast.success(t('saveSuccessShort'), { id: tid })
      setTimeout(() => setServicesSuccess(false), 3000)
    } catch {
      toast.error(t('saveErrorMsg'), { id: tid })
    } finally {
      setSavingServices(false)
    }
  }

  const handleSendEmailOtp = async () => {
    if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) throw new Error(t('invalidEmail'))
    const res = await fetch('/api/profile/edit/change-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'send', newEmail, userType: 'Teacher' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Failed to send code')
  }

  const handleVerifyEmailOtp = async (otp: string) => {
    const res = await fetch('/api/profile/edit/change-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'verify', newEmail, otp, userType: 'Teacher' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Invalid code')
    toast.success(t('emailUpdated'))
    window.location.href = '/login'
  }

  const handleSendPasswordOtp = async () => {
    const res = await fetch('/api/profile/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'send', userType: 'Teacher' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Failed to send code')
  }

  const handleVerifyPasswordOtp = async (otp: string) => {
    if (newPassword.length < 6) throw new Error(t('passwordMinLength'))
    const res = await fetch('/api/profile/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'verify', otp, newPassword, userType: 'Teacher' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Invalid code')
    toast.success(t('passwordUpdated'))
    setNewPassword('')
  }

  const dialogs = <>
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={handleAvatarFileChange}
      />

      <TranscriptsModal isOpen={transcriptsOpen} onClose={() => setTranscriptsOpen(false)} />
      <BookmarksModal isOpen={bookmarksOpen} onClose={() => setBookmarksOpen(false)} />

      {cropSrc && (
        <ImageCropEditor
          imageUrl={cropSrc}
          isOpen={cropOpen}
          onClose={() => { setCropOpen(false); if (cropSrc) URL.revokeObjectURL(cropSrc); setCropSrc(null) }}
          onSave={handleCropSave}
          hint={variant==='B'?'JPG, PNG, WebP · 5 MB':undefined}
          cropShape="circle"
          cropSize={300}
          aspectRatio={1}
        />
      )}

      <OtpModal
        isOpen={emailModalOpen}
        onClose={() => { setEmailModalOpen(false); setNewEmail('') }}
        title={t('changeEmailTitle')}
        description={t('changeEmailDesc')}
        onSendCode={handleSendEmailOtp}
        onVerify={handleVerifyEmailOtp}
        extraField={
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#8A8A9A', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t('newEmail')}</label>
            <input
              style={{ border: '1px solid #EBEBEB', borderRadius: '10px', padding: '9px 13px', fontSize: '13px', outline: 'none', fontFamily: 'inherit' }}
              type="email"
              value={newEmail}
              onChange={e => setNewEmail(e.target.value)}
              placeholder="new@email.com"
            />
          </div>
        }
      />

      <OtpModal
        isOpen={passwordModalOpen}
        onClose={() => { setPasswordModalOpen(false); setNewPassword('') }}
        title={t('changePasswordTitle')}
        description={t('changePasswordDesc')}
        onSendCode={handleSendPasswordOtp}
        onVerify={handleVerifyPasswordOtp}
        extraField={
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#8A8A9A', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t('newPassword')}</label>
            <input
              style={{ border: '1px solid #EBEBEB', borderRadius: '10px', padding: '9px 13px', fontSize: '13px', outline: 'none', fontFamily: 'inherit' }}
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="••••••"
            />
          </div>
        }
      />
    </>
  if(variant==='B') return <>
    <Workspace
      name={name} phone={phone} email={initialData.email} avatarUrl={avatarUrl}
      onName={setName} onPhone={setPhone} onEmail={()=>setEmailModalOpen(true)}
      onPassword={()=>setPasswordModalOpen(true)} onPhoto={()=>avatarInputRef.current?.click()}
      onRemove={()=>setAvatarUrl(null)} onTranscripts={()=>setTranscriptsOpen(true)} onBookmarks={()=>setBookmarksOpen(true)}
      dirty={name!==saved.name || phone!==saved.phone || avatarUrl!==saved.avatarUrl}
      reset={()=>{setName(saved.name);setPhone(saved.phone);setAvatarUrl(saved.avatarUrl)}}
      teacher teacherId={statsId} saving={savingPersonal||uploading} save={handleSavePersonal}
      createOnLoad={createServiceOnLoad && params.get('createService')==='1'} requiresSubjects={requiresSubjects}
      studentCount={studentCount} callCount={callCount} totalHours={totalHours} isVip={isVip} vipExpiresAt={vipExpiresAt}
      materials={<DashboardCenter materialsOnly statsId={statsId} studentCount={studentCount} callCount={callCount} isOwner ownerName={name}/>}
    />
    {dialogs}
  </>

  return (
    <div className={styles.wrapper}>
      <ProfileSubNav calendarHref={`/calendar/${statsId}`} statisticsHref={`/statistics/${statsId}`} filesHref='/files' lectureHref='/lecture' />
      <div
        className={styles.dashboard}
        style={{ gridTemplateColumns: `${leftWidth}px 1fr ${rightWidth}px` }}
      >
      {/* DashboardCenter removes the query on open. Keep the entry mode for this visit. */}
      {!createServiceOnLoad && <TeacherDashboardTutorial />}
      {/* Left resize handle */}
      <div className={styles.resizeHandle} style={{ left: leftWidth - 3 }} onMouseDown={startResize('left')} />
      {/* Right resize handle */}
      <div className={styles.resizeHandle} style={{ right: rightWidth - 3 }} onMouseDown={startResize('right')} />
      <div className={styles.colLeft}>
        <div className={`${styles.mobileStudentsWrap} ${studentsExpanded ? styles.expanded : ''}`}>
          <DashboardStudentSidebar teacherId={statsId} />
        </div>
        <button
          className={`${styles.mobileStudentsToggle} ${studentsExpanded ? styles.expanded : ''}`}
          onClick={() => setStudentsExpanded(v => !v)}
        >
          {studentsExpanded ? 'Свернуть' : 'Показать учеников полностью'}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      </div>

      <div className={styles.colCenter}><DashboardCenter
        statsId={statsId}
        studentCount={studentCount}
        callCount={callCount}
        todayLessons={todayLessons}
        isOwner={true}
        ownerName={name}
        createServiceOnLoad={createServiceOnLoad && params.get('createService') === '1'}
      /></div>

      <button
        className={`${styles.tabletProfileToggle} ${tabletProfileOpen ? styles.expanded : ''}`}
        onClick={() => setTabletProfileOpen(v => !v)}
        aria-label={tabletProfileOpen ? 'Свернуть профиль' : 'Показать профиль'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <polyline points="15 6 9 12 15 18" />
        </svg>
      </button>
      {tabletProfileOpen && (
        <div className={styles.tabletProfileBackdrop} onClick={() => setTabletProfileOpen(false)} />
      )}

      <div className={`${styles.colRight} ${tabletProfileOpen ? styles.tabletOpen : ''}`}><DashboardProfilePanel
        name={name}
        email={initialData.email}
        phone={phone}
        avatarUrl={avatarUrl}
        statsId={statsId}
        requiresSubjects={requiresSubjects && !createServiceOnLoad}
        skipTelegramWelcome={createServiceOnLoad}
        isVip={isVip}
        vipExpiresAt={vipExpiresAt}
        savingPersonal={savingPersonal}
        savingServices={savingServices}
        personalDirty={personalDirty}
        saveError={saveError}
        saveSuccess={saveSuccess}
        servicesSuccess={servicesSuccess}
        avatarInputRef={avatarInputRef}
        onNameChange={v => { setName(v); setPersonalDirty(true) }}
        onPhoneChange={v => { setPhone(v); setPersonalDirty(true) }}
        onAvatarUploadClick={() => avatarInputRef.current?.click()}
        onAvatarRemove={() => { setAvatarUrl(null); setPersonalDirty(true) }}
        onSavePersonal={handleSavePersonal}
        onSaveServices={handleSaveServices}
        onChangeEmail={() => setEmailModalOpen(true)}
        onChangePassword={() => setPasswordModalOpen(true)}
        onTranscripts={() => setTranscriptsOpen(true)}
        onBookmarks={() => setBookmarksOpen(true)}
        serviceLabels={serviceLabels}
      />

      {dialogs}
      </div>
      </div>
    </div>
  )
}
