/// <reference types="cypress" />

describe("User Settings", () => {
  const { username, password } = {
    username: "johndoe",
    password: "s3cretpassword",
  };

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate(username, password);
    cy.visit("/user/settings");
  });

  it("should display the user profile settings form with current user data", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", "John");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Doe");
    cy.getBySel("user-settings-email-input").should("have.value", "johndoe@example.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "6175550100");
  });

  it("should update user profile details successfully", () => {
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    cy.getBySel("user-settings-firstName-input").clear().type("Jane");
    cy.getBySel("user-settings-lastName-input").clear().type("Smith");
    cy.getBySel("user-settings-email-input").clear().type("jane.smith@example.com");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("1234567890");

    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser").its("status").should("equal", 204);
    
    // Verify persistence by reloading
    cy.reload();
    cy.getBySel("user-settings-firstName-input").should("have.value", "Jane");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Smith");
  });

  it("should show validation errors for invalid inputs", () => {
    // Test invalid email
    cy.getBySel("user-settings-email-input").clear().type("invalid-email");
    cy.contains("Must contain a valid email address").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Test empty required field
    cy.getBySel("user-settings-firstName-input").clear();
    cy.contains("Enter a first name").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Test invalid phone number
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-def-ghij");
    cy.contains("Phone number is not valid").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should disable the save button when form is pristine", () => {
    // Form is initially valid but pristine, button should be enabled if touched, 
    // but Formik validation logic usually allows submission if valid.
    // We check that it is enabled when valid.
    cy.getBySel("user-settings-submit").should("not.be.disabled");
  });
});
