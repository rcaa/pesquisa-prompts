describe("User Settings", () => {
  const onboardingUsername = "tpaige";
  const onboardingPassword = "s3cretPassword";

  beforeEach(() => {
    cy.task("db:seed");
  });

  it("renders user settings and updates profile information", () => {
    cy.login(onboardingUsername, onboardingPassword);

    // Navigate to User Settings via sidenav
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("include", "/user/settings");

    // Verify settings form and initial profile values
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", "Telly");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Paige");
    cy.getBySel("user-settings-email-input").should("have.value", "Telly.Paige@gmail.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "2025550114");

    // Update profile details
    cy.getBySel("user-settings-firstName-input").clear().type("UpdatedFirstName");
    cy.getBySel("user-settings-lastName-input").clear().type("UpdatedLastName");
    cy.getBySel("user-settings-email-input").clear().type("updated.email@example.com");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("5551234567");

    // Submit form
    cy.getBySel("user-settings-submit").click();

    // Verify changes persist after reload or re-entering settings
    cy.reload();
    cy.getBySel("user-settings-firstName-input").should("have.value", "UpdatedFirstName");
    cy.getBySel("user-settings-lastName-input").should("have.value", "UpdatedLastName");
    cy.getBySel("user-settings-email-input").should("have.value", "updated.email@example.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "5551234567");
  });

  it("validates required fields and invalid input formats", () => {
    cy.login(onboardingUsername, onboardingPassword);

    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("include", "/user/settings");

    // Clear required fields to test validation errors
    cy.getBySel("user-settings-firstName-input").clear();
    cy.getBySel("user-settings-lastName-input").clear();
    cy.getBySel("user-settings-email-input").clear();
    cy.getBySel("user-settings-phoneNumber-input").clear();

    // Submit button should be disabled when form is invalid
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Enter invalid email format and invalid phone number
    cy.getBySel("user-settings-email-input").type("invalid-email");
    cy.getBySel("user-settings-phoneNumber-input").type("abc");

    // Check helper texts / validation error messages
    cy.contains("Must contain a valid email address").should("be.visible");
    cy.contains("Phone number is not valid").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });
});
