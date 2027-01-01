'use client'

import dynamic from 'next/dynamic'
import {pushDataLayerEvent} from '@/shared/lib/analytics'
import {useCopy} from '@/widgets/ProfileB/copy'
const Workspace = dynamic(()=>import('@/widgets/ProfileB/Workspace'))

import OtpModal from '@/shared/ui/Modals/OtpModal/OtpModal'
import ImageCropEditor from '@/widgets/BaseUI/ImageCropEditor/ImageCropEditor'
import { BookmarksModal } from '@/widgets/Forms/ProfileEditForm/BookmarksModal'
import { TranscriptsModal } from '@/widgets/Forms/ProfileEditForm/TranscriptsModal'
import { StudentCenter } from '@/widgets/Dashboard/StudentCenter/StudentCenter'
import { StudentProfilePanel } from '@/widgets/Dashboard/StudentProfilePanel/StudentProfilePanel'
import type { GradeValue } from '@/shared/ui/inputs/GradeSelect/GradeSelect'
import { StudentStatsModal } from '@/widgets/Dashboard/StudentStatsModal/StudentStatsModal'
import { StudentTeachersSidebar } from '@/widgets/Dashboard/StudentTeachersSidebar/StudentTeachersSidebar'
import { ProfileSubNav } from '@/shared/ui/ProfileSubNav/ProfileSubNav'
import { useTranslations } from 'next-intl'
import { FC, useCallback, useEffect, useRef, useState } from 'react'
import { useUpdateProfile } from '@/features/hooks/User/useUpdateProfile'
import { toast } from 'sonner'
import { uploadFile } from '@/shared/lib/uploadFile'
import styles from './StudentDashboard.module.scss'

const LEFT_DEFAULT = 272
const RIGHT_DEFAULT = 296
const COL_MIN = 180
const COL_MAX = 860
const LS_KEY = 'student-dashboard-col-widths'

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
  schoolGrade: number | null
  courseNumber: number | null
}

interface Teacher {
  id: string
  name: string
  avatarUrl: string | null
  initials: string
  avatarColor: string
  avatarTextColor: string
  subject: string
  linkedAt: string
}

interface RoadmapAccess {
  roadmapId: string
  roadmap: {
    id: string
    title: string
    previewImageUrl: string | null
    price: number
    teacher: { id: string; name: string; avatarUrl: string | null }
    _count: { comments: number; ratings: number }
  }
}

interface ServiceBooking {
  id: string
  status: string
  finalPrice: number
  paid?: boolean
  createdAt: string
  service: {
    id: string
    title: string
    duration: number
    timeFrom: string
    timeTo: string
    price: number
    currency?: string
    photoUrl: string | null
    category: { translations: { langCode: string; name: string }[] } | null
    teacher: { id: string; name: string; avatarUrl: string | null }
  }
}

interface PersonalService {
  id: string
  title: string
  description: string | null
  duration: number
  timeFrom: string
  timeTo: string
  price: number
  photoUrl: string | null
  teacher: { id: string; name: string; avatarUrl: string | null }
  category: { translations: { langCode: string; name: string }[] } | null
}

interface ProfileApiResponse {
  lessonTimes?: string[]
  memberSince: string
  teacherCount: number
  callCount: number
  errorCount: number
  correctedCount: number
  teachers: Teacher[]
  roadmapAccess: RoadmapAccess[]
  serviceBookings: ServiceBooking[]
  personalServices: PersonalService[]
}

interface Props {
  variant?: "A"|"B"
  viewerId:string
  initialData: ProfileData
}

export const StudentDashboard: FC<Props> = ({ variant="A", viewerId, initialData }) => {
  const copy = useCopy()
  const t = useTranslations('dashboard')
  useEffect(()=>{
    pushDataLayerEvent('profile_view_variant',{variant, role:'student',forced:new URLSearchParams(location.search).has('profileVariant')})
  },[variant])
  const { mutateAsync: updateProfile } = useUpdateProfile('Student')

  // ── Resizable columns ──────────────────────────────────────
  const [leftWidth, setLeftWidth] = useState(LEFT_DEFAULT)
  const [rightWidth, setRightWidth] = useState(RIGHT_DEFAULT)

  useEffect(() => {
    const [l, r] = loadWidths()
    setLeftWidth(l)
    setRightWidth(r)
  }, [])

  const widthsRef = useRef({ left: leftWidth, right: rightWidth })
  useEffect(() => { widthsRef.current = { left: leftWidth, right: rightWidth } }, [leftWidth, rightWidth])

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
  const [gradeValue, setGradeValue] = useState<GradeValue | null>(
    initialData.schoolGrade ? { level: 'school', number: initialData.schoolGrade }
    : initialData.courseNumber ? { level: 'university', number: initialData.courseNumber }
    : null
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState(false)

  const [uploading, setUploading] = useState(false)
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [saved, setSaved] = useState({name, phone, avatarUrl, gradeValue})
  const [cropOpen, setCropOpen] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement | null>(null)

  const [emailModalOpen, setEmailModalOpen] = useState(false)
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [transcriptsOpen, setTranscriptsOpen] = useState(false)
  const [bookmarksOpen, setBookmarksOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)

  const [profileData, setProfileData] = useState<ProfileApiResponse | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)

  useEffect(() => {
    const header = document.querySelector('header') as HTMLElement | null
    if (!header) return
    header.style.marginBottom = '0'
    return () => { header.style.marginBottom = '' }
  }, [])

  useEffect(() => {
    fetch('/api/student/profile')
      .then(r => r.json())
      .then(d => { if (!d.error) setProfileData(d) })
      .catch(() => {})
      .finally(() => setProfileLoading(false))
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
    } catch {
      toast.error(t('saveErrorMsg'))
    } finally {setUploading(false)}
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveError('')
    setSaveSuccess(false)
    const tid = toast.loading(t('savingShort'))
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        avatarUrl,
        schoolGrade: gradeValue?.level === 'school' ? gradeValue.number : null,
        courseNumber: gradeValue?.level === 'university' ? gradeValue.number : null,
      })
      setSaved({name, phone, avatarUrl, gradeValue})
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
      toast.success(t('saveSuccessShort'), { id: tid })
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('saveErrorDefault')
      setSaveError(msg)
      toast.error(msg, { id: tid })
    } finally {
      setSaving(false)
    }
  }

  const handleSendEmailOtp = async () => {
    if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) throw new Error(t('invalidEmail'))
    const res = await fetch('/api/profile/edit/change-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'send', newEmail, userType: 'Student' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Ошибка отправки')
  }

  const handleVerifyEmailOtp = async (otp: string) => {
    const res = await fetch('/api/profile/edit/change-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'verify', newEmail, otp, userType: 'Student' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Неверный код')
    toast.success(t('emailUpdated'))
    window.location.href = '/login'
  }

  const handleSendPasswordOtp = async () => {
    const res = await fetch('/api/profile/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'send', userType: 'Student' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Ошибка отправки')
  }

  const handleVerifyPasswordOtp = async (otp: string) => {
    if (newPassword.length < 6) throw new Error(t('passwordMinLength'))
    const res = await fetch('/api/profile/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step: 'verify', otp, newPassword, userType: 'Student' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? 'Неверный код')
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

      <TranscriptsModal isOpen={transcriptsOpen} onClose={() => setTranscriptsOpen(false)} />
      <BookmarksModal isOpen={bookmarksOpen} onClose={() => setBookmarksOpen(false)} />
      <StudentStatsModal isOpen={statsOpen} onClose={() => setStatsOpen(false)} />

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
      dirty={name!==saved.name || phone!==saved.phone || avatarUrl!==saved.avatarUrl || gradeValue?.level!==saved.gradeValue?.level || gradeValue?.number!==saved.gradeValue?.number}
      reset={()=>{setName(saved.name);setPhone(saved.phone);setAvatarUrl(saved.avatarUrl);setGradeValue(saved.gradeValue)}}
      teacher={false} teacherId={viewerId} saving={saving||uploading} save={handleSave}
      grade={gradeValue} onGrade={setGradeValue}
      teachers={profileData?.teachers} lessonTimes={profileData?.lessonTimes} callCount={profileData?.callCount}
      materials={<StudentCenter materialsOnly teacherCount={profileData?.teacherCount ?? 0}
          callCount={profileData?.callCount ?? 0} errorCount={profileData?.errorCount ?? 0}
          roadmapAccess={profileData?.roadmapAccess ?? []} serviceBookings={profileData?.serviceBookings ?? []}
          personalServices={profileData?.personalServices ?? []} loading={profileLoading} userName={name}/>}
    />
    {dialogs}
  </>

  return (
    <div className={styles.wrapper}>
      <ProfileSubNav calendarHref='/student-calendar' filesHref='/files' lectureHref='/lecture' />
      <div
        className={styles.dashboard}
        style={{ gridTemplateColumns: `${leftWidth}px 1fr ${rightWidth}px` }}
      >
      {/* Left resize handle */}
      <div className={styles.resizeHandle} style={{ left: leftWidth - 3 }} onMouseDown={startResize('left')} />
      {/* Right resize handle */}
      <div className={styles.resizeHandle} style={{ right: rightWidth - 3 }} onMouseDown={startResize('right')} />

      <div className={styles.colLeft}>
        <StudentTeachersSidebar
          teachers={profileData?.teachers ?? []}
          loading={profileLoading}
        />
      </div>

      <div className={styles.colCenter}>
        <StudentCenter
          teacherCount={profileData?.teacherCount ?? 0}
          callCount={profileData?.callCount ?? 0}
          errorCount={profileData?.errorCount ?? 0}
          roadmapAccess={profileData?.roadmapAccess ?? []}
          serviceBookings={profileData?.serviceBookings ?? []}
          personalServices={profileData?.personalServices ?? []}
          loading={profileLoading}
          userName={name}
        />
      </div>

      <div className={styles.colRight}>
        <StudentProfilePanel
          name={name}
          email={initialData.email}
          phone={phone}
          avatarUrl={avatarUrl}
          gradeValue={gradeValue}
          onGradeChange={setGradeValue}
          memberSince={profileData?.memberSince ?? new Date().toISOString()}
          errorCount={profileData?.errorCount ?? 0}
          correctedCount={profileData?.correctedCount ?? 0}
          saving={saving}
          saveError={saveError}
          saveSuccess={saveSuccess}
          avatarInputRef={avatarInputRef}
          onNameChange={setName}
          onPhoneChange={setPhone}
          onAvatarUploadClick={() => avatarInputRef.current?.click()}
          onAvatarRemove={() => setAvatarUrl(null)}
          onSave={handleSave}
          onChangeEmail={() => setEmailModalOpen(true)}
          onChangePassword={() => setPasswordModalOpen(true)}
          onTranscripts={() => setTranscriptsOpen(true)}
          onBookmarks={() => setBookmarksOpen(true)}
          onStats={() => setStatsOpen(true)}
        />
      </div>

      {dialogs}
      </div>
    </div>
  )
}
