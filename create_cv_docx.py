#!/usr/bin/env python3
"""
Script to create a DOCX version of the dummy CV for testing the talent evaluator app.
"""

from docx import Document
from docx.shared import Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.shared import OxmlElement, qn

def create_cv_docx():
    # Create a new Document
    doc = Document()
    
    # Add title
    title = doc.add_heading('SARAH JOHNSON', 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    subtitle = doc.add_heading('Senior Software Engineer', level=1)
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    # Add a line break
    doc.add_paragraph()
    
    # Contact Information
    doc.add_heading('CONTACT INFORMATION', level=2)
    contact_info = [
        'Email: sarah.johnson@email.com',
        'Phone: (555) 123-4567',
        'LinkedIn: linkedin.com/in/sarahjohnson',
        'Location: San Francisco, CA'
    ]
    for info in contact_info:
        doc.add_paragraph(info)
    
    doc.add_paragraph()
    
    # Professional Summary
    doc.add_heading('PROFESSIONAL SUMMARY', level=2)
    summary = doc.add_paragraph()
    summary.add_run('Experienced Full-Stack Developer with 6+ years of expertise in modern web technologies, cloud architecture, and team leadership. Proven track record of delivering scalable applications and mentoring junior developers. Passionate about clean code, agile methodologies, and continuous learning.')
    
    doc.add_paragraph()
    
    # Technical Skills
    doc.add_heading('TECHNICAL SKILLS', level=2)
    skills = [
        'Programming Languages: JavaScript, TypeScript, Python, Java, Go',
        'Frontend: React, Vue.js, Angular, HTML5, CSS3, Sass, Tailwind CSS',
        'Backend: Node.js, Express, Django, Spring Boot, FastAPI',
        'Databases: PostgreSQL, MongoDB, Redis, MySQL',
        'Cloud & DevOps: AWS, Docker, Kubernetes, CI/CD, Terraform',
        'Tools: Git, Jira, Confluence, Figma, VS Code'
    ]
    for skill in skills:
        doc.add_paragraph(skill)
    
    doc.add_paragraph()
    
    # Professional Experience
    doc.add_heading('PROFESSIONAL EXPERIENCE', level=2)
    
    # Job 1
    doc.add_heading('Senior Software Engineer | TechCorp Inc. | 2021 - Present', level=3)
    job1_bullets = [
        'Led development of microservices architecture serving 1M+ daily users',
        'Mentored 3 junior developers and improved team productivity by 40%',
        'Implemented automated testing pipeline reducing bug reports by 60%',
        'Collaborated with product managers to define technical requirements',
        'Technologies: React, Node.js, AWS, PostgreSQL, Docker'
    ]
    for bullet in job1_bullets:
        doc.add_paragraph(bullet, style='List Bullet')
    
    # Job 2
    doc.add_heading('Software Engineer | StartupXYZ | 2019 - 2021', level=3)
    job2_bullets = [
        'Developed responsive web applications using React and Node.js',
        'Integrated third-party APIs and payment systems',
        'Participated in code reviews and agile development processes',
        'Reduced application load time by 50% through optimization',
        'Technologies: JavaScript, React, Express, MongoDB'
    ]
    for bullet in job2_bullets:
        doc.add_paragraph(bullet, style='List Bullet')
    
    # Job 3
    doc.add_heading('Junior Developer | WebSolutions Ltd | 2018 - 2019', level=3)
    job3_bullets = [
        'Built and maintained client websites and web applications',
        'Collaborated with design team to implement responsive layouts',
        'Wrote clean, maintainable code following best practices',
        'Technologies: HTML, CSS, JavaScript, PHP, MySQL'
    ]
    for bullet in job3_bullets:
        doc.add_paragraph(bullet, style='List Bullet')
    
    doc.add_paragraph()
    
    # Education
    doc.add_heading('EDUCATION', level=2)
    education = doc.add_paragraph()
    education.add_run('Bachelor of Science in Computer Science\n')
    education.add_run('University of California, Berkeley | 2014 - 2018\n')
    education.add_run('GPA: 3.7/4.0')
    
    doc.add_paragraph()
    
    # Certifications
    doc.add_heading('CERTIFICATIONS', level=2)
    certs = [
        'AWS Certified Solutions Architect - Associate',
        'Google Cloud Professional Developer',
        'Certified ScrumMaster (CSM)'
    ]
    for cert in certs:
        doc.add_paragraph(cert, style='List Bullet')
    
    doc.add_paragraph()
    
    # Projects
    doc.add_heading('PROJECTS', level=2)
    
    # Project 1
    doc.add_heading('E-commerce Platform', level=3)
    project1_desc = doc.add_paragraph()
    project1_desc.add_run('• Built full-stack e-commerce solution with React frontend and Node.js backend\n')
    project1_desc.add_run('• Implemented payment processing, inventory management, and admin dashboard\n')
    project1_desc.add_run('• Deployed on AWS with auto-scaling and monitoring')
    
    # Project 2
    doc.add_heading('Task Management App', level=3)
    project2_desc = doc.add_paragraph()
    project2_desc.add_run('• Developed collaborative project management tool using Vue.js and Express\n')
    project2_desc.add_run('• Features include real-time updates, file sharing, and team collaboration\n')
    project2_desc.add_run('• Integrated with Slack and email notifications')
    
    doc.add_paragraph()
    
    # Achievements
    doc.add_heading('ACHIEVEMENTS', level=2)
    achievements = [
        'Led team that won "Best Innovation" award at TechCorp annual conference',
        'Contributed to open-source projects with 500+ GitHub stars',
        'Speaker at local JavaScript meetup on "Modern React Patterns"',
        'Published technical articles on Medium with 10K+ views'
    ]
    for achievement in achievements:
        doc.add_paragraph(achievement, style='List Bullet')
    
    doc.add_paragraph()
    
    # Languages
    doc.add_heading('LANGUAGES', level=2)
    languages = [
        'English (Native)',
        'Spanish (Conversational)'
    ]
    for language in languages:
        doc.add_paragraph(language, style='List Bullet')
    
    doc.add_paragraph()
    
    # References
    doc.add_heading('REFERENCES', level=2)
    doc.add_paragraph('Available upon request')
    
    # Save the document
    doc.save('/Users/anuprerna/Downloads/X1/test_files/dummy_cv.docx')
    print("CV DOCX file created successfully!")

if __name__ == "__main__":
    create_cv_docx()
