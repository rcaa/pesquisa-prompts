describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("johndoe");
    cy.visit("/user/settings");
  });

  it("should render the user settings form with current user data", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", "John");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Doe");
    cy.getBySel("user-settings-email-input").should("have.value", "johndoe@test.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "6175550123");
  });

  it("should validate form fields and disable submit button when invalid", () => {
    // Clear fields to trigger validation
    cy.getBySel("user-settings-firstName-input").clear();
    cy.getBySel("user-settings-lastName-input").clear();
    cy.getBySel("user-settings-email-input").clear().type("invalid-email");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc");

    cy.getBySel("user-settings-submit").should("be.disabled");
    
    // Check for error messages
    cy.contains("Enter a first name").should("be.visible");
    cy.contains("Enter a last name").should("be.visible");
    cy.contains("Must contain a valid email address").should("be.visible");
    cy.contains("Phone number is not valid").should("be.visible");
  });

  it("should update user profile details successfully", () => {
    const newFirstName = "Jane";
    const newLastName = "Smith";
    const newEmail = "jane.smith@example.com";
    const newPhone = "1234567890";

    cy.getBySel("user-settings-firstName-input").clear().type(newFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(newLastName);
    cy.getBySel("user-settings-email-input").clear().type(newEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(newPhone);

    cy.getBySel("user-settings-submit").click();

    // Verify the form reflects the updated values after re-render/reload
    cy.reload();
    cy.getBySel("user-settings-firstName-input").should("have.value", newFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", newLastName);
    cy.getBySel("user-settings-email-input").should("have.value", newEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", newPhone);
  });
});
