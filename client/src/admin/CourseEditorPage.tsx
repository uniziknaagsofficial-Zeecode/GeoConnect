import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { SEMESTER_LABELS } from '../../../shared/types';
import { Button, ButtonAnchor } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { ApiError, adminApi, keys } from '../lib/api';
import { plural } from '../lib/format';
import { useSeo } from '../lib/useSeo';
import { CourseForm } from './CourseForm';
import { MaterialsManager } from './MaterialsManager';
import { AdminPageHeader, Card, ConfirmDialog, useInvalidateContent, useNotice } from './ui';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function BackLink() {
  return (
    <Link to="/admin/courses" className="text-link admin-back">
      <Icon name="arrowLeft" /> All courses
    </Link>
  );
}

function NewCourse() {
  const navigate = useNavigate();
  useSeo('New course');
  return (
    <>
      <BackLink />
      <AdminPageHeader eyebrow="Content" title="New course">
        <p>Add the course first. You’ll upload its PDFs on the next screen.</p>
      </AdminPageHeader>
      <div className="editor editor--new">
        <Card title="Course details">
          <CourseForm onSaved={(course) => navigate(`/admin/courses/${course.id}`, { replace: true })} />
        </Card>
      </div>
    </>
  );
}

function EditCourse({ id }: { id: string }) {
  const navigate = useNavigate();
  const notify = useNotice();
  const invalidate = useInvalidateContent();
  const [confirming, setConfirming] = useState(false);
  const course = useQuery({ queryKey: keys.admin.course(id), queryFn: () => adminApi.course(id) });
  useSeo(course.data ? `${course.data.code} · Courses` : 'Course');

  const remove = useMutation({
    mutationFn: () => adminApi.deleteCourse(id),
    onSuccess: async () => {
      setConfirming(false);
      notify(`${course.data?.code ?? 'The course'} and its PDFs were deleted.`);
      navigate('/admin/courses', { replace: true });
      await invalidate();
    },
  });

  if (course.isPending) return <LoadingState label="Loading the course" className="state--page" />;
  if (course.isError) {
    if (course.error instanceof ApiError && course.error.status === 404) {
      return (
        <>
          <BackLink />
          <EmptyState title="This course doesn’t exist any more">
            <p>It may have been deleted by another admin.</p>
          </EmptyState>
        </>
      );
    }
    return <ErrorState error={course.error} title="Could not load the course" onRetry={() => course.refetch()} />;
  }

  const data = course.data;
  return (
    <>
      <BackLink />
      <AdminPageHeader
        eyebrow={
          <>
            {data.level} Level{data.semester && ` · ${SEMESTER_LABELS[data.semester]}`}
          </>
        }
        title={data.code}
        actions={
          <>
            <ButtonAnchor href={`/courses/${data.slug}`} target="_blank" rel="noopener" variant="secondary" icon="external">
              View on site
            </ButtonAnchor>
            <Button variant="ghost" icon="trash" className="btn--ghost-danger" onClick={() => setConfirming(true)}>
              Delete course
            </Button>
          </>
        }
      >
        <p className="admin-head__subtitle">{data.title}</p>
      </AdminPageHeader>

      <div className="editor">
        <MaterialsManager course={data} />
        <Card title="Course details" className="editor__details">
          <CourseForm key={data.id} course={data} />
        </Card>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Delete ${data.code}?`}
        confirmLabel="Delete course"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onClose={() => {
          setConfirming(false);
          remove.reset();
        }}
      >
        <p>
          <strong>
            {data.code} {data.title}
          </strong>{' '}
          will be removed from the site
          {data.materials.length > 0 && <>, together with its {plural(data.materials.length, 'PDF')} and their download history</>}
          . This can’t be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}

export function CourseEditorPage() {
  const { id } = useParams();
  if (!id) return <NewCourse />;
  if (!UUID.test(id)) {
    return (
      <>
        <BackLink />
        <EmptyState title="That isn’t a course address">
          <p>Pick a course from the list instead.</p>
        </EmptyState>
      </>
    );
  }
  return <EditCourse key={id} id={id} />;
}
